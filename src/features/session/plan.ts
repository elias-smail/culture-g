/**
 * File de session SIMPLE et PROVISOIRE : de quoi faire tourner l'écran de session.
 *
 * Ce qu'elle fait :
 *   - le récit du jour : celui déjà lu aujourd'hui (reprise), sinon le prochain
 *     pas encore lu ;
 *   - ses cartes d'abord, puis toutes les révisions dues (les plus en retard d'abord) ;
 *   - enfin les cartes ratées aujourd'hui et pas encore réussies (reprise après
 *     une interruption).
 *
 * Ce qu'elle ne fait PAS encore (PR « logique de session ») : le plafond de
 * 30 révisions et le « pas de récit si trop de retard » (#6), la rotation
 * stricte des thèmes, le mélange à égalité de retard.
 *
 * Tout passe par une seule fonction, loadSessionPlan : la PR suivante n'aura
 * qu'à remplacer ce fichier, l'écran ne changera pas.
 */
import { initialState, type SrsState } from '@/features/srs/sm2';
import { rowToCard, rowToStory, type CardRow, type StoryRow } from '@/db/rows';
import type { IsoDate } from '@/lib/date';
import type { Card, Story } from '@/types/content';

import type { SessionDb } from './db';
import type { QueueItem, SessionPlan } from './types';

interface CardWithStateRow extends CardRow {
  easiness: number;
  interval_days: number;
  repetitions: number;
  due_date: string;
}

export async function loadSessionPlan(db: SessionDb, day: IsoDate): Promise<SessionPlan> {
  const done = await db.getFirstAsync<{ day: string }>(
    `SELECT day FROM streak_days WHERE day = ? AND kind = 'done'`,
    [day],
  );
  if (done) {
    return { day, story: null, storyAlreadyRead: false, queue: [], alreadyDone: true };
  }

  // 1. Le récit du jour : déjà lu aujourd'hui (reprise) ou le prochain pas lu.
  const readToday = await db.getFirstAsync<StoryRow>(
    `SELECT s.* FROM stories s JOIN story_reads r ON r.story_id = s.id
     WHERE r.read_on = ? ORDER BY s.id LIMIT 1`,
    [day],
  );
  const storyRow =
    readToday ??
    (await db.getFirstAsync<StoryRow>(
      `SELECT * FROM stories
       WHERE retired = 0 AND id NOT IN (SELECT story_id FROM story_reads)
       ORDER BY sort_order,
         CASE theme WHEN 'histoire' THEN 0 WHEN 'geo' THEN 1 WHEN 'sciences' THEN 2 ELSE 3 END
       LIMIT 1`,
      [],
    ));
  const story = storyRow ? rowToStory(storyRow) : null;

  const queue: QueueItem[] = [];

  // 2. Les cartes du récit, dans l'ordre des passages.
  if (story && !readToday) {
    // Récit pas encore lu : ses cartes n'ont pas encore d'état SM-2.
    const cards = await cardsOfStory(db, story);
    for (const card of cards) {
      queue.push({ card, srs: initialState(day), isNew: true, isRetry: false });
    }
  }

  // 3. Les cartes dues (cartes du récit lu aujourd'hui comprises), du récit
  //    d'abord, puis les plus en retard.
  const due = await db.getAllAsync<CardWithStateRow>(
    `SELECT c.*, st.easiness, st.interval_days, st.repetitions, st.due_date
     FROM card_state st JOIN cards c ON c.id = st.card_id
     WHERE st.due_date <= ? AND c.retired = 0
     ORDER BY (c.story_id = ?) DESC, st.due_date, c.id`,
    [day, story?.id ?? ''],
  );
  for (const row of due) {
    queue.push({
      card: rowToCard(row),
      srs: stateOf(row),
      isNew: readToday !== null && row.story_id === readToday.id,
      isRetry: false,
    });
  }

  // 4. Les ratées du jour pas encore rattrapées : leur DERNIÈRE réponse
  //    d'aujourd'hui a une note < 3. Elles ne sont plus « dues » (SM-2 les a
  //    mises à demain), mais #4 veut qu'on les réussisse avant de finir.
  const retries = await db.getAllAsync<CardWithStateRow>(
    `SELECT c.*, st.easiness, st.interval_days, st.repetitions, st.due_date
     FROM review_log l
     JOIN cards c ON c.id = l.card_id
     JOIN card_state st ON st.card_id = l.card_id
     WHERE l.id IN (SELECT MAX(id) FROM review_log WHERE session_day = ? GROUP BY card_id)
       AND l.quality < 3 AND c.retired = 0 AND st.due_date > ?
     ORDER BY l.id`,
    [day, day],
  );
  for (const row of retries) {
    queue.push({
      card: rowToCard(row),
      srs: stateOf(row),
      isNew: readToday !== null && row.story_id === readToday.id,
      isRetry: true,
    });
  }

  return {
    day,
    story,
    storyAlreadyRead: readToday !== null,
    queue,
    alreadyDone: false,
  };
}

async function cardsOfStory(db: SessionDb, story: Story): Promise<Card[]> {
  const rows = await db.getAllAsync<CardRow>(
    `SELECT * FROM cards WHERE story_id = ? AND retired = 0`,
    [story.id],
  );
  const byId = new Map(rows.map((row) => [row.id, rowToCard(row)]));
  // Ordre des cartes = ordre des passages (#10).
  return story.segments.map((s) => byId.get(s.cardId)).filter((c): c is Card => c !== undefined);
}

function stateOf(row: CardWithStateRow): SrsState {
  return {
    easiness: row.easiness,
    intervalDays: row.interval_days,
    repetitions: row.repetitions,
    dueDate: row.due_date,
  };
}
