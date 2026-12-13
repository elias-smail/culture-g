/**
 * Déroulé d'une session quotidienne (5-10 min) :
 *   1. un mini-récit qui introduit 3 à 5 nouvelles notions ;
 *   2. les cartes du jour (nouvelles + celles que SM-2 a planifiées pour aujourd'hui).
 *
 * On modélise ça comme une petite machine à états : l'écran affiche
 * l'étape en cours et passe à la suivante.
 */
import type { Card, Story } from '@/types/content';

export type SessionStep =
  | { kind: 'story'; story: Story }
  | { kind: 'cards'; cards: Card[]; index: number }
  | { kind: 'done' };

// TODO (PR session) : buildSession(db, today) qui choisit le récit et les cartes du jour.
