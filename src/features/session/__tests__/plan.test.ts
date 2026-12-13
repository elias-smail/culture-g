/**
 * @jest-environment node
 *
 * Tests de la file de session et des écritures, sur le vrai SQL (sql.js),
 * comme pour src/db/__tests__.
 */
import { afterEach, beforeAll, beforeEach, describe, expect, it } from '@jest/globals';
import initSqlJs, { type Database, type SqlJsStatic, type SqlValue } from 'sql.js';

import fixture from '@/content/__fixtures__/exemple-1789.json';
import { syncContent } from '@/db/syncContent';
import { MIGRATIONS } from '@/db/schema';
import { addDays } from '@/lib/date';
import type { Card, Story } from '@/types/content';

import type { SessionDb } from '../db';
import { loadSessionPlan } from '../plan';
import { loadDayStats, markDayDone, markStoryRead, recordAnswer } from '../repository';

const DAY = '2026-12-13';
let SQL: SqlJsStatic;
let raw: Database;
let db: SessionDb;

beforeAll(async () => {
  SQL = await initSqlJs();
});

beforeEach(async () => {
  raw = new SQL.Database();
  raw.exec('PRAGMA foreign_keys = ON;');
  for (const migration of MIGRATIONS) raw.exec(migration);
  db = adapt(raw);
  const copy = structuredClone(fixture);
  await syncContent(db, { stories: copy.stories as Story[], cards: copy.cards as Card[] });
});

afterEach(() => raw.close());

function adapt(database: Database): SessionDb {
  const all = <T>(source: string, params: SqlValue[]): T[] => {
    const stmt = database.prepare(source);
    stmt.bind(params);
    const rows: T[] = [];
    while (stmt.step()) rows.push(stmt.getAsObject() as T);
    stmt.free();
    return rows;
  };
  return {
    async getAllAsync<T>(source: string, params: SqlValue[]) {
      return all<T>(source, params);
    },
    async getFirstAsync<T>(source: string, params: SqlValue[]) {
      return all<T>(source, params)[0] ?? null;
    },
    async runAsync(source, params) {
      database.run(source, params);
      return { changes: database.getRowsModified() };
    },
    async withTransactionAsync(task) {
      database.exec('BEGIN');
      try {
        await task();
        database.exec('COMMIT');
      } catch (error) {
        database.exec('ROLLBACK');
        throw error;
      }
    },
  };
}

const ids = (plan: Awaited<ReturnType<typeof loadSessionPlan>>) => plan.queue.map((i) => i.card.id);

describe('loadSessionPlan', () => {
  it('premier jour : le récit 1789 puis ses 4 cartes en QCM, dans l’ordre des passages', async () => {
    const plan = await loadSessionPlan(db, DAY);
    expect(plan.story?.id).toBe('histoire-001');
    expect(plan.storyAlreadyRead).toBe(false);
    expect(ids(plan)).toEqual(['histoire-001-1', 'histoire-001-2', 'histoire-001-3', 'histoire-001-4']);
    expect(plan.queue.every((i) => i.isNew && !i.isRetry && i.srs.repetitions === 0)).toBe(true);
  });

  it('reprise : récit lu, une carte réussie, une ratée -> direct aux cartes restantes puis la ratée', async () => {
    const first = await loadSessionPlan(db, DAY);
    await markStoryRead(db, first.story!, DAY);
    await recordAnswer(db, first.queue[0], 4, 'qcm', DAY);
    await recordAnswer(db, first.queue[1], 1, 'qcm', DAY);

    const resumed = await loadSessionPlan(db, DAY);
    expect(resumed.storyAlreadyRead).toBe(true);
    expect(ids(resumed)).toEqual(['histoire-001-3', 'histoire-001-4', 'histoire-001-2']);
    expect(resumed.queue[2].isRetry).toBe(true);
  });

  it('une ratée rattrapée ne repasse plus', async () => {
    const first = await loadSessionPlan(db, DAY);
    await markStoryRead(db, first.story!, DAY);
    const after = await recordAnswer(db, first.queue[0], 1, 'qcm', DAY);
    await recordAnswer(db, { ...first.queue[0], srs: after, isRetry: true }, 4, 'qcm', DAY);
    const resumed = await loadSessionPlan(db, DAY);
    expect(ids(resumed)).not.toContain('histoire-001-1');
  });

  it('session finie : plus rien ce jour-là', async () => {
    await markDayDone(db, DAY);
    const plan = await loadSessionPlan(db, DAY);
    expect(plan.alreadyDone).toBe(true);
    expect(plan.queue).toEqual([]);
  });

  it('le lendemain : plus de récit (épuisés), les cartes réussies hier sont dues, en retourner', async () => {
    const first = await loadSessionPlan(db, DAY);
    await markStoryRead(db, first.story!, DAY);
    for (const item of first.queue) await recordAnswer(db, item, 4, 'qcm', DAY);
    await markDayDone(db, DAY);

    const next = await loadSessionPlan(db, addDays(DAY, 1));
    expect(next.story).toBeNull();
    expect(next.queue).toHaveLength(4);
    expect(next.queue.every((i) => !i.isNew && i.srs.repetitions === 1)).toBe(true);
  });
});

describe('recordAnswer', () => {
  it('journalise la réponse et met SM-2 à jour, sauf pour un repassage', async () => {
    const plan = await loadSessionPlan(db, DAY);
    await markStoryRead(db, plan.story!, DAY);
    const after = await recordAnswer(db, plan.queue[0], 4, 'qcm', DAY);
    expect(after).toMatchObject({ repetitions: 1, intervalDays: 1, dueDate: '2026-12-14' });

    const retry = { ...plan.queue[1], isRetry: true };
    expect(await recordAnswer(db, retry, 4, 'qcm', DAY)).toBe(retry.srs);

    const logs = await db.getAllAsync<{ is_retry: number }>('SELECT is_retry FROM review_log ORDER BY id', []);
    expect(logs.map((l) => l.is_retry)).toEqual([0, 1]);
  });
});

describe('loadDayStats', () => {
  it('compte les notions nouvelles, les révisions et les réussites du premier coup', async () => {
    const plan = await loadSessionPlan(db, DAY);
    await markStoryRead(db, plan.story!, DAY);
    await recordAnswer(db, plan.queue[0], 4, 'qcm', DAY);
    const after = await recordAnswer(db, plan.queue[1], 1, 'qcm', DAY);
    await recordAnswer(db, { ...plan.queue[1], srs: after, isRetry: true }, 4, 'qcm', DAY);
    expect(await loadDayStats(db, DAY)).toEqual({ newCards: 2, reviews: 0, firstTry: 1 });

    const tomorrow = addDays(DAY, 1);
    const next = await loadSessionPlan(db, tomorrow);
    await recordAnswer(db, next.queue[0], 5, 'flip', tomorrow);
    expect(await loadDayStats(db, tomorrow)).toEqual({ newCards: 0, reviews: 1, firstTry: 1 });
  });
});
