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
 * Tout ici est en fonctions PURES : mêmes entrées => même sortie, aucun accès
 * à SQLite, à l'horloge ou à l'écran. La date du jour est passée en paramètre,
 * ce qui rend le module trivial à tester. C'est la couche base de données qui
 * lira/écrira SrsState dans la table card_state.
 *
 * Toutes les dates sont des jours LOCAUX (fuseau du téléphone) au format
 * AAAA-MM-JJ. L'appelant obtient « aujourd'hui » avec todayLocal() de
 * src/lib/date.ts, jamais avec new Date().toISOString() qui donne la date UTC.
 *
 * Référence : P. Wozniak, "SuperMemo 2" (1987), https://super-memory.com/english/ol/sm2.htm
 */

import { addDays, assertIsoDate, type IsoDate } from '../../lib/date';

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
  /** Jour local de la prochaine révision, format AAAA-MM-JJ. */
  dueDate: IsoDate;
}

/** Facteur de facilité d'une carte neuve. */
export const INITIAL_EASINESS = 2.5;
/** Plancher du facteur de facilité : en dessous, les intervalles stagneraient. */
export const MIN_EASINESS = 1.3;
/** Note minimale pour considérer la réponse comme bonne. */
export const PASSING_QUALITY = 3;

/** État d'une carte jamais vue : à réviser aujourd'hui. */
export function initialState(today: IsoDate): SrsState {
  assertIsoDate(today);
  return { easiness: INITIAL_EASINESS, intervalDays: 0, repetitions: 0, dueDate: today };
}

/**
 * Nouveau facteur de facilité après une note q :
 *   EF' = EF + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02))
 * Concrètement : q=5 -> +0.10, q=4 -> +0.00, q=3 -> -0.14,
 * q=2 -> -0.32, q=1 -> -0.54, q=0 -> -0.80. Jamais sous 1.3.
 */
export function nextEasiness(easiness: number, quality: Quality): number {
  const gap = 5 - quality;
  const updated = easiness + (0.1 - gap * (0.08 + gap * 0.02));
  // Arrondi à 2 décimales pour éviter que les erreurs de flottants
  // (0.1 + 0.2 = 0.30000000000000004) s'accumulent dans la base.
  return Math.max(MIN_EASINESS, roundTo2(updated));
}

/**
 * Calcule le nouvel état d'une carte après une révision faite le jour `today`.
 *
 * - Note >= 3 (réussi) : 1re réussite -> 1 jour, 2e -> 6 jours,
 *   ensuite intervalle précédent x facteur de facilité (arrondi).
 * - Note < 3 (raté) : on repart de zéro, la carte revient demain.
 * - Dans les deux cas, le facteur de facilité est mis à jour.
 */
export function review(state: SrsState, quality: Quality, today: IsoDate): SrsState {
  assertQuality(quality);
  assertIsoDate(today);

  let repetitions: number;
  let intervalDays: number;

  if (quality >= PASSING_QUALITY) {
    if (state.repetitions === 0) {
      intervalDays = 1;
    } else if (state.repetitions === 1) {
      intervalDays = 6;
    } else {
      // On utilise l'EF d'AVANT la mise à jour, comme dans la version de référence.
      intervalDays = Math.round(state.intervalDays * state.easiness);
    }
    repetitions = state.repetitions + 1;
  } else {
    repetitions = 0;
    intervalDays = 1;
  }

  return {
    easiness: nextEasiness(state.easiness, quality),
    intervalDays,
    repetitions,
    dueDate: addDays(today, intervalDays),
  };
}

/** La carte doit-elle être révisée ce jour-là ? (en retard compris) */
export function isDue(state: SrsState, today: IsoDate): boolean {
  assertIsoDate(today);
  // Les dates AAAA-MM-JJ se comparent correctement comme des chaînes.
  return state.dueDate <= today;
}

// --- Garde-fous -------------------------------------------------------------
// TypeScript vérifie les types à la compilation, mais une note qui vient de la
// base ou d'un écran peut très bien valoir 7 ou 3.5 à l'exécution.
// (La vérification des dates, assertIsoDate, vit dans src/lib/date.ts.)

function assertQuality(quality: number): asserts quality is Quality {
  if (!Number.isInteger(quality) || quality < 0 || quality > 5) {
    throw new RangeError(`Note SM-2 invalide : ${quality} (attendu un entier de 0 à 5)`);
  }
}

function roundTo2(n: number): number {
  return Math.round(n * 100) / 100;
}
