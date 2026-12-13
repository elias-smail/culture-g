/**
 * Algorithme SM-2 (SuperMemo 2) : décide QUAND revoir une carte.
 *
 * Principe : plus tu réponds bien à une carte, plus l'intervalle avant
 * la prochaine révision s'allonge (1 jour, puis 6, puis de plus en plus).
 * Si tu te trompes, la carte repart de zéro.
 *
 * À chaque révision, l'utilisateur donne une note de qualité de 0 à 5 :
 *   5 = parfait, 4 = bon avec hésitation, 3 = bon mais difficile,
 *   2 / 1 / 0 = raté (de "presque" à "aucune idée").
 *
 * Ce fichier ne contient pour l'instant que les types et la signature.
 * L'implémentation (et ses tests) arrivera dans une PR dédiée.
 */

/** Note donnée après une révision. */
export type Quality = 0 | 1 | 2 | 3 | 4 | 5;

/** État de mémorisation d'une carte, stocké dans la table card_state. */
export interface SrsState {
  /** Facteur de facilité (EF), commence à 2.5 et ne descend jamais sous 1.3. */
  easiness: number;
  /** Intervalle actuel en jours avant la prochaine révision. */
  intervalDays: number;
  /** Nombre de bonnes réponses d'affilée. */
  repetitions: number;
  /** Date de la prochaine révision, format AAAA-MM-JJ. */
  dueDate: string;
}

/** État d'une carte jamais vue : à réviser aujourd'hui. */
export function initialState(today: string): SrsState {
  return { easiness: 2.5, intervalDays: 0, repetitions: 0, dueDate: today };
}

/**
 * Calcule le nouvel état d'une carte après une révision.
 * TODO (PR SM-2) : implémenter la formule et écrire les tests.
 */
export function review(_state: SrsState, _quality: Quality, _today: string): SrsState {
  throw new Error('SM-2 pas encore implémenté');
}
