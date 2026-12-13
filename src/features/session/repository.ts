/**
 * Écritures de la session en base. Chaque action est enregistrée TOUT DE
 * SUITE (#4) : si l'appli est fermée en plein milieu, rien n'est perdu et
 * loadSessionPlan (plan.ts) repart au bon endroit.
 */
import { initialState, review, type Quality, type SrsState } from '@/features/srs/sm2';
import type { IsoDate } from '@/lib/date';
import type { Story } from '@/types/content';

import type { SessionDb } from './db';
import type { AnswerMode, DayStats, QueueItem } from './types';

const UPSERT_CARD_STATE = `
  INSERT INTO card_state (card_id, easiness, interval_days, repetitions, due_date)
  VALUES (?, ?, ?, ?, ?)
  ON CONFLICT(card_id) DO UPDATE SET
    easiness = excluded.easiness,
    interval_days = excluded.interval_days,
    repetitions = excluded.repetitions,
    due_date = excluded.due_date`;

/**
 * Récit terminé : on le note comme lu et ses cartes entrent dans SM-2
 * (état initial, dues aujourd'hui). INSERT OR IGNORE : relire ne casse rien.
 */
export async function markStoryRead(db: SessionDb, story: Story, day: IsoDate): Promise<void> {
  const start = initialState(day);
  await db.withTransactionAsync(async () => {
    await db.runAsync(`INSERT OR IGNORE INTO story_reads (story_id, read_on) VALUES (?, ?)`, [
      story.id,
      day,
    ]);
    for (const segment of story.segments) {
      await db.runAsync(
        `INSERT OR IGNORE INTO card_state (card_id, easiness, interval_days, repetitions, due_date)
         VALUES (?, ?, ?, ?, ?)`,
        [segment.cardId, start.easiness, start.intervalDays, start.repetitions, start.dueDate],
      );
    }
  });
}

/**
 * Enregistre une réponse et renvoie l'état SM-2 de la carte APRÈS la réponse.
 * Un repassage (isRetry) est journalisé mais ne touche pas à SM-2 (#4).
 */
export async function recordAnswer(
  db: SessionDb,
  item: QueueItem,
  quality: Quality,
  mode: AnswerMode,
  day: IsoDate,
  now: Date = new Date(),
): Promise<SrsState> {
  const after = item.isRetry ? item.srs : review(item.srs, quality, day);
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `INSERT INTO review_log (card_id, session_day, answered_at, quality, mode, is_retry)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [item.card.id, day, now.toISOString(), quality, mode, item.isRetry ? 1 : 0],
    );
    if (!item.isRetry) {
      await db.runAsync(UPSERT_CARD_STATE, [
        item.card.id,
        after.easiness,
        after.intervalDays,
        after.repetitions,
        after.dueDate,
      ]);
    }
  });
  return after;
}

/** Session finie (#7) : le jour compte pour la série. */
export async function markDayDone(db: SessionDb, day: IsoDate): Promise<void> {
  await db.runAsync(`INSERT OR IGNORE INTO streak_days (day, kind) VALUES (?, 'done')`, [day]);
}

/**
 * Les chiffres de l'écran de fin, calculés depuis le journal (donc justes
 * même après une reprise). Seules les premières réponses comptent.
 */
export async function loadDayStats(db: SessionDb, day: IsoDate): Promise<DayStats> {
  const row = await db.getFirstAsync<{ newCards: number; reviews: number; firstTry: number }>(
    `SELECT
       COALESCE(SUM(r.story_id IS NOT NULL), 0) AS newCards,
       COALESCE(SUM(r.story_id IS NULL), 0)     AS reviews,
       COALESCE(SUM(l.quality >= 3), 0)         AS firstTry
     FROM review_log l
     JOIN cards c ON c.id = l.card_id
     LEFT JOIN story_reads r ON r.story_id = c.story_id AND r.read_on = l.session_day
     WHERE l.session_day = ? AND l.is_retry = 0`,
    [day],
  );
  return row ?? { newCards: 0, reviews: 0, firstTry: 0 };
}
