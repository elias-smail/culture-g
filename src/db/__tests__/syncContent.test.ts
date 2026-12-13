/**
 * @jest-environment node
 *
 * Tests de la synchro du contenu (décision #11).
 *
 * Comme pour schema.test.ts, on fait tourner le vrai SQL dans sql.js
 * (SQLite compilé en WebAssembly). Un petit adaptateur donne à sql.js les
 * deux méthodes d'expo-sqlite dont syncContent a besoin.
 */
import { afterEach, beforeAll, beforeEach, describe, expect, it } from '@jest/globals';
import initSqlJs, { type Database, type SqlJsStatic, type SqlValue } from 'sql.js';

import type { ContentBundle } from '@/content';
import fixture from '@/content/__fixtures__/exemple-1789.json';
import type { Card, Story } from '@/types/content';

import { rowToCard, rowToStory, type CardRow, type StoryRow } from '../rows';
import { MIGRATIONS } from '../schema';
import { syncContent, type ContentDb } from '../syncContent';

let SQL: SqlJsStatic;
let db: Database;

beforeAll(async () => {
  SQL = await initSqlJs();
});

beforeEach(() => {
  db = new SQL.Database();
  db.exec('PRAGMA foreign_keys = ON;');
  for (const migration of MIGRATIONS) db.exec(migration);
});

afterEach(() => db.close());

// --- utilitaires ---------------------------------------------------------------

/** sql.js est synchrone ; on l'habille pour qu'il ressemble à expo-sqlite. */
function adapt(database: Database): ContentDb {
  return {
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

function selectAll<T>(sql: string): T[] {
  const stmt = db.prepare(sql);
  const rows: T[] = [];
  while (stmt.step()) rows.push(stmt.getAsObject() as T);
  stmt.free();
  return rows;
}

/** Une copie fraîche de l'exemple 1789, qu'on peut modifier dans chaque test. */
function content(): ContentBundle {
  const copy = structuredClone(fixture);
  return { stories: copy.stories as Story[], cards: copy.cards as Card[] };
}

const storiesInDb = () => selectAll<StoryRow>('SELECT * FROM stories ORDER BY id').map(rowToStory);
const cardsInDb = () => selectAll<CardRow>('SELECT * FROM cards ORDER BY id').map(rowToCard);

/** Un 2e récit d'histoire, pour les tests qui en ont besoin. */
function secondStory(order: number): { story: Story; card: Card } {
  const story: Story = {
    ...content().stories[0],
    id: 'histoire-002',
    order,
    title: 'Un autre récit',
    segments: [{ text: 'Un **passage**.', cardId: 'histoire-002-1' }],
  };
  const card: Card = { ...content().cards[0], id: 'histoire-002-1', storyId: 'histoire-002' };
  return { story, card };
}

// --- tests ---------------------------------------------------------------------

describe('premier lancement', () => {
  it('copie tout le contenu dans une base vide', async () => {
    const report = await syncContent(adapt(db), content());

    expect(report).toEqual({ stories: 1, cards: 4, orphansRetired: 0 });
    expect(storiesInDb()).toEqual(content().stories.map((s) => ({ ...s, retired: false })));
    expect(cardsInDb()).toEqual(content().cards.map((c) => ({ ...c, retired: false })));
  });
});

describe('lancements suivants', () => {
  it('relancer la synchro ne duplique rien et ne change rien', async () => {
    await syncContent(adapt(db), content());
    const before = { stories: storiesInDb(), cards: cardsInDb() };

    await syncContent(adapt(db), content());
    await syncContent(adapt(db), content());

    expect({ stories: storiesInDb(), cards: cardsInDb() }).toEqual(before);
  });

  it('applique une correction sans toucher à la progression', async () => {
    await syncContent(adapt(db), content());
    db.run("INSERT INTO card_state (card_id, easiness, interval_days, repetitions, due_date) VALUES ('histoire-001-1', 2.6, 6, 2, '2026-12-20')");
    db.run("INSERT INTO review_log (card_id, session_day, answered_at, quality, mode) VALUES ('histoire-001-1', '2026-12-13', '2026-12-13T10:00:00+01:00', 4, 'qcm')");
    db.run("INSERT INTO story_reads (story_id, read_on) VALUES ('histoire-001', '2026-12-13')");

    const fixed = content();
    fixed.cards[0].question = 'Quelle assemblée le roi réunit-il en mai 1789 ?';
    fixed.cards[0].distractors = ['Le Parlement de Paris', "L'Assemblée constituante", 'La Convention'];
    fixed.stories[0].title = "L'été 1789";
    await syncContent(adapt(db), fixed);

    expect(cardsInDb()[0].question).toBe('Quelle assemblée le roi réunit-il en mai 1789 ?');
    expect(cardsInDb()[0].distractors[0]).toBe('Le Parlement de Paris');
    expect(storiesInDb()[0].title).toBe("L'été 1789");
    expect(selectAll('SELECT card_id, easiness, interval_days, repetitions, due_date FROM card_state')).toEqual([
      { card_id: 'histoire-001-1', easiness: 2.6, interval_days: 6, repetitions: 2, due_date: '2026-12-20' },
    ]);
    expect(selectAll('SELECT * FROM review_log')).toHaveLength(1);
    expect(selectAll('SELECT * FROM story_reads')).toHaveLength(1);
  });

  it('ajoute un nouveau récit et ses cartes à côté des anciens', async () => {
    await syncContent(adapt(db), content());

    const next = content();
    const { story, card } = secondStory(2);
    next.stories.push(story);
    next.cards.push(card);
    await syncContent(adapt(db), next);

    expect(storiesInDb().map((s) => s.id)).toEqual(['histoire-001', 'histoire-002']);
    expect(cardsInDb()).toHaveLength(5);
  });

  it("supporte que deux récits échangent leur order (UNIQUE (theme, sort_order) n'explose pas)", async () => {
    const v1 = content();
    const { story, card } = secondStory(2);
    v1.stories.push(story);
    v1.cards.push(card);
    await syncContent(adapt(db), v1);

    // Version suivante : le nouveau récit doit passer AVANT l'ancien.
    const v2 = structuredClone(v1);
    v2.stories[0].order = 2;
    v2.stories[1].order = 1;
    await syncContent(adapt(db), v2);

    expect(storiesInDb().map((s) => [s.id, s.order])).toEqual([
      ['histoire-001', 2],
      ['histoire-002', 1],
    ]);
  });
});

describe('retrait (retired)', () => {
  it('retire une carte marquée retired: true en gardant son historique', async () => {
    await syncContent(adapt(db), content());
    db.run("INSERT INTO card_state (card_id, due_date) VALUES ('histoire-001-2', '2026-12-14')");

    const next = content();
    next.cards[1].retired = true;
    await syncContent(adapt(db), next);

    expect(cardsInDb().map((c) => c.retired)).toEqual([false, true, false, false]);
    expect(selectAll('SELECT card_id FROM card_state')).toEqual([{ card_id: 'histoire-001-2' }]);
  });

  it('peut remettre en service un élément retiré', async () => {
    const retired = content();
    retired.stories[0].retired = true;
    await syncContent(adapt(db), retired);
    expect(storiesInDb()[0].retired).toBe(true);

    await syncContent(adapt(db), content());
    expect(storiesInDb()[0].retired).toBe(false);
  });

  it("retire par précaution ce qui a disparu du JSON, sans le supprimer", async () => {
    const v1 = content();
    const { story, card } = secondStory(2);
    v1.stories.push(story);
    v1.cards.push(card);
    await syncContent(adapt(db), v1);

    // Le récit 2 et sa carte disparaissent du JSON (le script devrait l'empêcher).
    const report = await syncContent(adapt(db), content());

    expect(report.orphansRetired).toBe(2);
    expect(storiesInDb().map((s) => [s.id, s.retired])).toEqual([
      ['histoire-001', false],
      ['histoire-002', true],
    ]);
    expect(cardsInDb().find((c) => c.id === 'histoire-002-1')?.retired).toBe(true);
  });
});

describe('en cas de problème', () => {
  it('annule TOUT si une écriture échoue au milieu (transaction)', async () => {
    await syncContent(adapt(db), content());
    const before = { stories: storiesInDb(), cards: cardsInDb() };

    // La 1re carte est corrigée (écriture qui réussit), mais la 3e n'a que
    // 2 distracteurs : la contrainte CHECK de la table la refuse.
    const broken = content();
    broken.stories[0].title = 'Titre qui ne doit jamais arriver en base';
    broken.cards[0].question = 'Question qui ne doit jamais arriver en base ?';
    broken.cards[2].distractors = ['un', 'deux'];

    await expect(syncContent(adapt(db), broken)).rejects.toThrow(/CHECK/);
    expect({ stories: storiesInDb(), cards: cardsInDb() }).toEqual(before);
  });

  it("refuse un contenu aux liens cassés sans même toucher à la base", async () => {
    const broken = content();
    broken.cards[0].storyId = 'histoire-999';

    await expect(syncContent(adapt(db), broken)).rejects.toThrow(/récit inconnu \(histoire-999\)/);
    expect(storiesInDb()).toEqual([]);
  });
});
