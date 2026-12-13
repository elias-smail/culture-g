/**
 * Vérifications du contenu côté app, juste avant de le recopier dans SQLite.
 *
 * Le gros du contrôle est fait en Python (scripts/generate_content/models.py)
 * avant même que le JSON soit commité. Ici on ne revérifie que les LIENS
 * entre récits et cartes, parce que ce sont eux qui casseraient l'app :
 * une carte dont le récit n'existe pas ferait échouer la clé étrangère en
 * base, un passage qui pointe vers une carte inconnue planterait l'écran de
 * récit. Le reste (3 distracteurs, thème valide...) est déjà garanti par les
 * contraintes CHECK du schéma SQLite.
 */
import { CARD_ID_PATTERN, STORY_ID_PATTERN } from '@/types/content';

import type { ContentBundle } from './index';

/** Renvoie la liste des problèmes trouvés (vide = tout va bien). */
export function findContentErrors({ stories, cards }: ContentBundle): string[] {
  const errors: string[] = [];

  const storyIds = new Set<string>();
  for (const story of stories) {
    if (!STORY_ID_PATTERN.test(story.id)) errors.push(`id de récit mal formé : ${story.id}`);
    if (storyIds.has(story.id)) errors.push(`id de récit en double : ${story.id}`);
    storyIds.add(story.id);
  }

  const cardIds = new Set<string>();
  for (const card of cards) {
    if (!CARD_ID_PATTERN.test(card.id)) errors.push(`id de carte mal formé : ${card.id}`);
    if (cardIds.has(card.id)) errors.push(`id de carte en double : ${card.id}`);
    cardIds.add(card.id);
    if (!storyIds.has(card.storyId)) {
      errors.push(`la carte ${card.id} pointe vers un récit inconnu (${card.storyId})`);
    }
  }

  for (const story of stories) {
    for (const segment of story.segments) {
      if (!cardIds.has(segment.cardId)) {
        errors.push(`le récit ${story.id} pointe vers une carte inconnue (${segment.cardId})`);
      }
    }
  }

  return errors;
}
