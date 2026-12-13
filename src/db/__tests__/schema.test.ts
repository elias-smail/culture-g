/**
 * @jest-environment node
 *
 * Tests du schéma SQLite (migration v1).
 *
 * L'app utilise expo-sqlite, qui n'existe que sur le téléphone. Pour tester
 * le SQL sur l'ordi, on exécute exactement les mêmes MIGRATIONS dans sql.js :
 * le vrai moteur SQLite compilé en WebAssembly, qui tourne dans Node.
 * Le SQL étant le même, si une contrainte marche ici, elle marche sur Android.
 */
import { afterEach, beforeAll, beforeEach, describe, expect, it } from '@jest/globals';
import initSqlJs, { type Database, type SqlJsStatic, type SqlValue } from 'sql.js';

import fixture from '@/content/__fixtures__/exemple-1789.json';
import type { Card, Story } from '@/types/content';

import { cardToRow, rowToCard, rowToStory, storyToRow, type CardRow, type StoryRow } from '../rows';
import { MIGRATIONS } from '../schema';

const story = fixture.stories[0] as Story;
const cards = fixture.cards as Card[];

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

// --- petits utilitaires -------------------------------------------------------

function insert(table: string, row: Record<string, SqlValue>): void {
  const cols = Object.keys(row);
  db.run(
    `INSERT INTO ${table} (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`,
    cols.map((c) => row[c]),
  );
}

function selectAll<T>(sql: string): T[] {
  const stmt = db.prepare(sql);
  const rows: T[] = [];
  while (stmt.step()) rows.push(stmt.getAsObject() as T);
  stmt.free();
  return rows;
}

function insertContent(): void {
  insert('stories', { ...storyToRow(story) });
  for (const card of cards) insert('cards', { ...cardToRow(card) });
}

// --- tests ---------------------------------------------------------------------

describe('migration v1', () => {
  it('crée les 6 tables prévues', () => {
    const tables = selectAll<{ name: string }>(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name",
    ).map((r) => r.name);
    expect(tables).toEqual(['card_state', 'cards', 'review_log', 'stories', 'story_reads', 'streak_days']);
  });

  it("accepte l'exemple de référence (1789) et le relit à l'identique", () => {
    insertContent();

    const [storyRow] = selectAll<StoryRow>('SELECT * FROM stories');
    expect(rowToStory(storyRow)).toEqual({ ...story, retired: false });

    const cardRows = selectAll<CardRow>('SELECT * FROM cards ORDER BY id');
    expect(cardRows.map(rowToCard)).toEqual(cards.map((c) => ({ ...c, retired: false })));
  });
});

describe('contraintes du contenu', () => {
  it('refuse un thème inconnu', () => {
    expect(() => insert('stories', { ...storyToRow(story), theme: 'actu' })).toThrow(/CHECK/);
  });

  it('refuse deux récits avec le même order dans un thème', () => {
    insert('stories', { ...storyToRow(story) });
    expect(() => insert('stories', { ...storyToRow(story), id: 'histoire-002' })).toThrow(/UNIQUE/);
  });

  it("refuse une carte dont le récit n'existe pas (clé étrangère)", () => {
    expect(() => insert('cards', { ...cardToRow(cards[0]) })).toThrow(/FOREIGN KEY/);
  });

  it("refuse une carte qui n'a pas exactement 3 distracteurs", () => {
    insert('stories', { ...storyToRow(story) });
    const row = cardToRow(cards[0]);
    expect(() => insert('cards', { ...row, distractors: '["a", "b"]' })).toThrow(/CHECK/);
    expect(() => insert('cards', { ...row, distractors: 'pas du json' })).toThrow();
  });

  it('refuse un retired qui ne vaut ni 0 ni 1', () => {
    expect(() => insert('stories', { ...storyToRow(story), retired: 2 })).toThrow(/CHECK/);
  });

  it('met à jour une carte sans perdre sa progression (upsert prévu en #11)', () => {
    insertContent();
    insert('card_state', { card_id: 'histoire-001-1', easiness: 2.6, interval_days: 6, repetitions: 2, due_date: '2026-12-20' });

    db.run(
      `INSERT INTO cards (id, story_id, question, answer, distractors, explanation, retired)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET question = excluded.question, retired = excluded.retired`,
      Object.values(cardToRow({ ...cards[0], question: 'Question corrigée ?', retired: true })),
    );

    const [card] = selectAll<CardRow>("SELECT * FROM cards WHERE id = 'histoire-001-1'");
    expect(card.question).toBe('Question corrigée ?');
    expect(card.retired).toBe(1);
    expect(selectAll('SELECT * FROM card_state')).toHaveLength(1);
  });
});

describe('contraintes de la progression', () => {
  beforeEach(insertContent);

  it('enregistre un état SM-2 et refuse un état incohérent', () => {
    insert('card_state', { card_id: 'histoire-001-1', due_date: '2026-12-13' });
    const [state] = selectAll<Record<string, SqlValue>>('SELECT * FROM card_state');
    expect(state).toEqual({ card_id: 'histoire-001-1', easiness: 2.5, interval_days: 0, repetitions: 0, due_date: '2026-12-13' });

    expect(() => insert('card_state', { card_id: 'histoire-001-2', easiness: 1.2, due_date: '2026-12-13' })).toThrow(/CHECK/);
    expect(() => insert('card_state', { card_id: 'histoire-001-3', due_date: '13/12/2026' })).toThrow(/CHECK/);
    expect(() => insert('card_state', { card_id: 'histoire-999-1', due_date: '2026-12-13' })).toThrow(/FOREIGN KEY/);
  });

  it('journalise une réponse et refuse une note hors 0-5 ou un mode inconnu', () => {
    const answer = { card_id: 'histoire-001-1', session_day: '2026-12-13', answered_at: '2026-12-13T23:55:00+01:00', quality: 4, mode: 'qcm' };
    insert('review_log', answer);
    insert('review_log', { ...answer, quality: 1, is_retry: 1 });
    expect(selectAll('SELECT * FROM review_log')).toHaveLength(2);

    expect(() => insert('review_log', { ...answer, quality: 6 })).toThrow(/CHECK/);
    expect(() => insert('review_log', { ...answer, mode: 'saisie' })).toThrow(/CHECK/);
  });

  it('note un récit comme lu une seule fois', () => {
    insert('story_reads', { story_id: 'histoire-001', read_on: '2026-12-13' });
    expect(() => insert('story_reads', { story_id: 'histoire-001', read_on: '2026-12-14' })).toThrow(/UNIQUE/);
    expect(() => insert('story_reads', { story_id: 'geo-001', read_on: '2026-12-13' })).toThrow(/FOREIGN KEY/);
  });

  it('accepte un jour fait ou gelé, une seule fois par jour', () => {
    insert('streak_days', { day: '2026-12-12', kind: 'done' });
    insert('streak_days', { day: '2026-12-13', kind: 'frozen' });
    expect(() => insert('streak_days', { day: '2026-12-13', kind: 'done' })).toThrow(/UNIQUE/);
    expect(() => insert('streak_days', { day: '2026-12-14', kind: 'skipped' })).toThrow(/CHECK/);
  });

  it("empêche de supprimer une carte qui a de l'historique (on la retire à la place)", () => {
    insert('card_state', { card_id: 'histoire-001-1', due_date: '2026-12-13' });
    expect(() => db.run("DELETE FROM cards WHERE id = 'histoire-001-1'")).toThrow(/FOREIGN KEY/);
  });
});
