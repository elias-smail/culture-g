/**
 * Types du contenu pédagogique (cartes et mini-récits).
 * Ils décrivent la forme des données produites par le script Python
 * (scripts/generate_content) et stockées dans SQLite.
 */

export type Theme = 'histoire' | 'geo' | 'sciences' | 'arts';

export const THEMES: readonly Theme[] = ['histoire', 'geo', 'sciences', 'arts'];

/** Une carte de révision : une question, une réponse, un peu de contexte. */
export interface Card {
  id: string;
  theme: Theme;
  question: string;
  answer: string;
  /** Une ou deux phrases pour comprendre (affichées après la réponse). */
  explanation?: string;
  /** Le récit qui introduit cette notion, s'il y en a un. */
  storyId?: string;
}

/** Un mini-récit de 1-2 minutes qui relie 3 à 5 notions (donc 3 à 5 cartes). */
export interface Story {
  id: string;
  theme: Theme;
  title: string;
  body: string;
  cardIds: string[];
}
