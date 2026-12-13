/**
 * Synchro du contenu (décision #11) : à chaque lancement, on recopie TOUT le
 * contenu embarqué (src/content/*.json) dans les tables `stories` et `cards`.
 *
 * Deux idées clés :
 *
 *   - UPSERT (« update or insert ») : pour chaque élément, on tente un
 *     INSERT ; si une ligne avec le même id existe déjà, SQLite fait un
 *     UPDATE à la place (`ON CONFLICT(id) DO UPDATE`). Résultat : une
 *     nouvelle carte est ajoutée, une carte corrigée est mise à jour, et
 *     comme on ne supprime jamais rien, la progression (card_state,
 *     review_log...) qui pointe vers ces id reste intacte.
 *
 *   - TRANSACTION : tout se fait dans un seul BEGIN ... COMMIT. Si une
 *     seule écriture échoue, SQLite annule tout (ROLLBACK) et la base garde
 *     le contenu de la version précédente, en entier. Jamais de mélange
 *     « moitié ancien contenu, moitié nouveau ». Bonus : SQLite n'écrit sur
 *     le disque qu'une fois au COMMIT au lieu d'une fois par ligne, c'est
 *     beaucoup plus rapide.
 */
import type { ContentBundle } from '@/content';
import { findContentErrors } from '@/content/checkContent';

import { cardToRow, storyToRow } from './rows';

/**
 * Le strict nécessaire dont la synchro a besoin pour parler à la base.
 *
 * Le SQLiteDatabase d'expo-sqlite a déjà ces deux méthodes, on peut donc
 * lui passer directement. Dans les tests, un petit adaptateur autour de
 * sql.js fait la même chose sur l'ordi. C'est pour ça qu'on ne dépend pas
 * d'expo-sqlite ici : ce module n'existe que sur le téléphone.
 */
export interface ContentDb {
  runAsync(source: string, params: (string | number | null)[]): Promise<{ changes: number }>;
  withTransactionAsync(task: () => Promise<void>): Promise<void>;
}

export interface SyncReport {
  stories: number;
  cards: number;
  /** Éléments présents en base mais absents du JSON, retirés par précaution. */
  orphansRetired: number;
}

/**
 * Décalage appliqué à tous les sort_order avant l'upsert. Voir l'étape 1
 * plus bas : il suffit qu'il soit plus grand que n'importe quel vrai `order`.
 */
const ORDER_SHIFT = 1_000_000;

const UPSERT_STORY = `
  INSERT INTO stories (id, theme, sort_order, title, segments, outro, retired)
  VALUES (?, ?, ?, ?, ?, ?, ?)
  ON CONFLICT(id) DO UPDATE SET
    theme = excluded.theme,
    sort_order = excluded.sort_order,
    title = excluded.title,
    segments = excluded.segments,
    outro = excluded.outro,
    retired = excluded.retired`;

const UPSERT_CARD = `
  INSERT INTO cards (id, story_id, question, answer, distractors, explanation, retired)
  VALUES (?, ?, ?, ?, ?, ?, ?)
  ON CONFLICT(id) DO UPDATE SET
    story_id = excluded.story_id,
    question = excluded.question,
    answer = excluded.answer,
    distractors = excluded.distractors,
    explanation = excluded.explanation,
    retired = excluded.retired`;

export async function syncContent(db: ContentDb, content: ContentBundle): Promise<SyncReport> {
  // 0. On vérifie AVANT d'ouvrir la transaction : un contenu incohérent ne
  //    touche pas du tout à la base.
  const errors = findContentErrors(content);
  if (errors.length > 0) {
    throw new Error(`Contenu embarqué invalide :\n- ${errors.join('\n- ')}`);
  }

  let orphansRetired = 0;

  await db.withTransactionAsync(async () => {
    // 1. On « gare » tous les sort_order existants hors de portée.
    //    Pourquoi : la table impose UNIQUE (theme, sort_order) et SQLite
    //    vérifie cette règle ligne par ligne, pas à la fin de la transaction.
    //    Si une mise à jour échange les order de deux récits (A: 1 -> 2,
    //    B: 2 -> 1), écrire A en premier créerait un doublon temporaire avec
    //    B, et tout échouerait. Une fois tout décalé de +1 000 000, plus
    //    aucun vrai order n'est occupé, et l'upsert remet chacun à sa place.
    await db.runAsync('UPDATE stories SET sort_order = sort_order + ?', [ORDER_SHIFT]);

    // 2. Les récits d'abord, puis les cartes : une carte pointe vers son
    //    récit (clé étrangère), le récit doit donc exister avant elle.
    for (const story of content.stories) {
      await db.runAsync(UPSERT_STORY, Object.values(storyToRow(story)));
    }
    for (const card of content.cards) {
      await db.runAsync(UPSERT_CARD, Object.values(cardToRow(card)));
    }

    // 3. Filet de sécurité : un élément en base qui a disparu du JSON.
    //    Normalement impossible (le script refuse qu'un id disparaisse, #11),
    //    mais si ça arrive, on ne peut pas le supprimer (sa progression
    //    pointe dessus), alors on le retire : il sort des sessions.
    //    json_each(?) transforme la liste d'id envoyée en JSON en une petite
    //    table, ce qui évite de construire un `IN (?, ?, ?...)` à rallonge.
    const storyIds = JSON.stringify(content.stories.map((s) => s.id));
    const cardIds = JSON.stringify(content.cards.map((c) => c.id));
    const retiredStories = await db.runAsync(
      'UPDATE stories SET retired = 1 WHERE retired = 0 AND id NOT IN (SELECT value FROM json_each(?))',
      [storyIds],
    );
    const retiredCards = await db.runAsync(
      'UPDATE cards SET retired = 1 WHERE retired = 0 AND id NOT IN (SELECT value FROM json_each(?))',
      [cardIds],
    );
    orphansRetired = retiredStories.changes + retiredCards.changes;
  });

  return { stories: content.stories.length, cards: content.cards.length, orphansRetired };
}
