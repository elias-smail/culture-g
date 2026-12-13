/**
 * Types partagés de la session quotidienne (#4) :
 *   1. le mini-récit du jour, lu passage par passage ;
 *   2. ses cartes (premier passage, en QCM) ;
 *   3. les révisions dues (cartes programmées par SM-2 pour aujourd'hui ou en retard) ;
 *   4. les cartes ratées, qui repassent en fin de session jusqu'à être réussies.
 */
import type { SrsState } from '@/features/srs/sm2';
import type { IsoDate } from '@/lib/date';
import type { Card, Story } from '@/types/content';

/** Comment on répond à une carte (#5). */
export type AnswerMode = 'qcm' | 'flip';

/** Une carte dans la file de la session. */
export interface QueueItem {
  card: Card;
  /** État SM-2 de la carte AVANT cette réponse. */
  srs: SrsState;
  /** true = carte introduite par le récit du jour (« notion nouvelle »). */
  isNew: boolean;
  /** true = repassage d'une carte ratée : ne compte pas pour SM-2 (#4). */
  isRetry: boolean;
}

/** Tout ce qu'il faut pour dérouler la session d'un jour. */
export interface SessionPlan {
  /** Jour local où la session a commencé (#7). */
  day: IsoDate;
  /** Récit du jour, ou null s'il n'y en a pas (récits épuisés, session déjà finie). */
  story: Story | null;
  /** true = le récit a déjà été lu aujourd'hui (reprise) : on va direct aux cartes (#4). */
  storyAlreadyRead: boolean;
  /** Les cartes à passer, dans l'ordre. */
  queue: QueueItem[];
  /** true = la session de ce jour est déjà terminée. */
  alreadyDone: boolean;
}

/** Les trois chiffres de l'écran de fin (#13). */
export interface DayStats {
  newCards: number;
  reviews: number;
  firstTry: number;
}
