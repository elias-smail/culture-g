/**
 * Le contenu embarqué dans l'app (src/content/stories.json et cards.json).
 *
 * Metro (le « bundler » d'Expo, qui assemble tout le JS de l'app) sait
 * importer un fichier .json directement : son contenu est copié dans l'app
 * au moment du build. Pas besoin de réseau, le contenu est toujours là.
 */
import type { Card, Story } from '@/types/content';

import cards from './cards.json';
import stories from './stories.json';

/** Tout le contenu d'un coup : ce que la synchro recopie dans SQLite. */
export interface ContentBundle {
  stories: Story[];
  cards: Card[];
}

/**
 * Le contenu livré avec cette version de l'app.
 *
 * Le `as` est nécessaire : un JSON importé est typé `string` partout
 * (TypeScript ne sait pas que `theme` vaut forcément 'histoire', etc.).
 * Le format est garanti ailleurs : par Pydantic à la génération, et par
 * findContentErrors + un test qui vérifie le vrai fichier.
 */
export function loadBundledContent(): ContentBundle {
  return { stories: stories as Story[], cards: cards as Card[] };
}

export { findContentErrors } from './checkContent';
