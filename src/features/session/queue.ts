/**
 * Règles pures de la file de cartes : aucun accès à la base ni à l'écran,
 * donc faciles à tester. L'écran et la base s'appuient dessus.
 */
import { PASSING_QUALITY, type Quality, type SrsState } from '@/features/srs/sm2';
import type { Card } from '@/types/content';

import type { AnswerMode, QueueItem } from './types';

/**
 * Mode de réponse (#5) : QCM tant que la carte n'a pas de réussite d'affilée
 * (premier passage juste après le récit, ou juste après un raté), carte à
 * retourner ensuite.
 */
export function modeFor(item: QueueItem): AnswerMode {
  return item.srs.repetitions === 0 ? 'qcm' : 'flip';
}

/** Note SM-2 d'un QCM (#5) : 4 et pas 5 si c'est juste, parce qu'un QCM peut se deviner. */
export function qcmQuality(correct: boolean): Quality {
  return correct ? 4 : 1;
}

/** Les 4 boutons de la carte retournée (#5). */
export const FLIP_GRADES: readonly { label: string; quality: Quality; hint: string }[] = [
  { label: 'Raté', quality: 1, hint: 'demain' },
  { label: 'Difficile', quality: 3, hint: 'bientôt' },
  { label: 'Bien', quality: 4, hint: 'plus tard' },
  { label: 'Facile', quality: 5, hint: 'bien plus tard' },
];

export function isPassing(quality: Quality): boolean {
  return quality >= PASSING_QUALITY;
}

/**
 * File après une réponse à la PREMIÈRE carte de la file :
 * on la retire, et si c'est raté (note < 3) elle repasse tout à la fin (#4),
 * avec son nouvel état SM-2 (donc en QCM, puisque repetitions repart à 0).
 */
export function advanceQueue(queue: QueueItem[], quality: Quality, srsAfter: SrsState): QueueItem[] {
  const [head, ...rest] = queue;
  if (!head) return queue;
  if (isPassing(quality)) return rest;
  return [...rest, { ...head, srs: srsAfter, isRetry: true }];
}

/**
 * Les 4 propositions du QCM, mélangées. Le mélange dépend de l'id de la carte
 * (et pas du hasard) : si l'écran se redessine, les réponses ne bougent pas.
 */
export function qcmOptions(card: Card): string[] {
  const options = [card.answer, ...card.distractors];
  let seed = 0;
  for (const char of card.id) seed = (seed * 31 + char.charCodeAt(0)) >>> 0;
  // Mélange de Fisher-Yates, avec un petit générateur pseudo-aléatoire (LCG) initialisé par seed.
  for (let i = options.length - 1; i > 0; i--) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const j = seed % (i + 1);
    [options[i], options[j]] = [options[j], options[i]];
  }
  return options;
}

/**
 * Découpe un passage de récit en morceaux normaux et en morceaux `**en gras**`
 * (la notion, affichée en jaune). « a **b** c » -> [a, b(gras), c].
 */
export function splitBold(text: string): { text: string; bold: boolean }[] {
  return text
    .split(/\*\*(.+?)\*\*/g)
    .map((part, i) => ({ text: part, bold: i % 2 === 1 }))
    .filter((part) => part.text.length > 0);
}
