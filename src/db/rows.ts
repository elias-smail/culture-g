/**
 * Conversion entre les objets du contenu (src/types/content.ts) et les lignes
 * des tables SQLite (src/db/schema.ts).
 *
 * Pourquoi une couche dédiée : le JSON et TypeScript parlent en camelCase
 * avec des vrais booléens et des tableaux, SQLite en snake_case avec des
 * 0/1 et du texte. On fait la traduction à UN seul endroit, et la synchro du
 * contenu (PR suivante) comme la logique de session n'auront qu'à appeler
 * ces fonctions.
 */
import type { Card, Story, StorySegment, Theme } from '@/types/content';

/** Une ligne de la table `stories`, telle que SQLite la renvoie. */
export interface StoryRow {
  id: string;
  theme: Theme;
  sort_order: number;
  title: string;
  /** JSON de StorySegment[] */
  segments: string;
  outro: string;
  retired: 0 | 1;
}

/** Une ligne de la table `cards`, telle que SQLite la renvoie. */
export interface CardRow {
  id: string;
  story_id: string;
  question: string;
  answer: string;
  /** JSON de string[] (3 éléments) */
  distractors: string;
  explanation: string | null;
  retired: 0 | 1;
}

export function storyToRow(story: Story): StoryRow {
  return {
    id: story.id,
    theme: story.theme,
    sort_order: story.order,
    title: story.title,
    segments: JSON.stringify(story.segments),
    outro: story.outro,
    retired: story.retired ? 1 : 0,
  };
}

export function rowToStory(row: StoryRow): Story {
  return {
    id: row.id,
    theme: row.theme,
    order: row.sort_order,
    title: row.title,
    segments: JSON.parse(row.segments) as StorySegment[],
    outro: row.outro,
    retired: row.retired === 1,
  };
}

export function cardToRow(card: Card): CardRow {
  return {
    id: card.id,
    story_id: card.storyId,
    question: card.question,
    answer: card.answer,
    distractors: JSON.stringify(card.distractors),
    explanation: card.explanation ?? null,
    retired: card.retired ? 1 : 0,
  };
}

export function rowToCard(row: CardRow): Card {
  const card: Card = {
    id: row.id,
    storyId: row.story_id,
    question: row.question,
    answer: row.answer,
    distractors: JSON.parse(row.distractors) as string[],
    retired: row.retired === 1,
  };
  if (row.explanation !== null) card.explanation = row.explanation;
  return card;
}
