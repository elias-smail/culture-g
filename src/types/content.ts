/**
 * Types du contenu pédagogique (mini-récits et cartes).
 *
 * Ils décrivent la forme EXACTE des fichiers src/content/stories.json et
 * src/content/cards.json, produits par le script Python
 * (scripts/generate_content/models.py valide la même forme côté Python).
 * Si tu changes un champ ici, change-le aussi là-bas, et inversement.
 *
 * Décisions de référence : #5 (distracteurs), #6 (order), #10 (format d'un
 * récit), #11 (id stables, retired).
 */

export type Theme = 'histoire' | 'geo' | 'sciences' | 'arts';

/** Ordre de rotation des thèmes (#6) : histoire -> géo -> sciences -> arts. */
export const THEMES: readonly Theme[] = ['histoire', 'geo', 'sciences', 'arts'];

/**
 * Id stables (#11), attribués une seule fois par le script, jamais réutilisés :
 *   récit = thème + numéro sur 3 chiffres, ex. `histoire-007`
 *   carte = id du récit + rang de la carte, ex. `histoire-007-2`
 * Ce sont de simples `string` en TypeScript (un JSON importé ne donne que des
 * string) ; le format est vérifié par Pydantic à la génération.
 */
export type StoryId = string;
export type CardId = string;

export const STORY_ID_PATTERN = /^(histoire|geo|sciences|arts)-\d{3}$/;
export const CARD_ID_PATTERN = /^(histoire|geo|sciences|arts)-\d{3}-\d+$/;

/** Nombre de mauvaises réponses proposées en QCM (#5). */
export const DISTRACTOR_COUNT = 3;

/**
 * Un passage du récit : il présente UNE notion, écrite en `**gras**` dans
 * `text`, et c'est la carte `cardId` qui la teste.
 */
export interface StorySegment {
  text: string;
  cardId: CardId;
}

/** Un mini-récit de ~1 min qui relie 3 à 5 notions (#10). */
export interface Story {
  id: StoryId;
  theme: Theme;
  /** Rang dans le thème : le prochain récit montré est le plus petit `order` pas encore lu (#6, #11). */
  order: number;
  title: string;
  /** 3 à 5 passages, dans l'ordre de lecture. L'ordre des cartes du récit suit celui-ci. */
  segments: StorySegment[];
  /** La chute : une phrase qui relie le tout. */
  outro: string;
  /** `true` = retiré : plus jamais proposé, mais gardé pour ne pas casser la progression (#11). */
  retired?: boolean;
}

/** Une carte de révision, toujours rattachée au récit qui l'introduit. */
export interface Card {
  id: CardId;
  storyId: StoryId;
  question: string;
  answer: string;
  /** Exactement 3 (DISTRACTOR_COUNT) mauvaises réponses crédibles, pour le QCM (#5). */
  distractors: string[];
  /** Une ou deux phrases pour comprendre (affichées après la réponse). */
  explanation?: string;
  retired?: boolean;
}

/** Thème d'une carte, lu dans son id (`histoire-007-2` -> `histoire`). */
export function themeOfCard(cardId: CardId): Theme {
  return cardId.split('-')[0] as Theme;
}
