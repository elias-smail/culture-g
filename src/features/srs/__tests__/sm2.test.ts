import { describe, expect, it } from '@jest/globals';
import {
  INITIAL_EASINESS,
  MIN_EASINESS,
  initialState,
  isDue,
  nextEasiness,
  review,
  type Quality,
  type SrsState,
} from '../sm2';

const TODAY = '2026-12-13';

describe('initialState', () => {
  it('crée une carte neuve à réviser aujourd’hui', () => {
    expect(initialState(TODAY)).toEqual({
      easiness: INITIAL_EASINESS,
      intervalDays: 0,
      repetitions: 0,
      dueDate: TODAY,
    });
  });
});

describe('nextEasiness', () => {
  // Variation attendue du facteur de facilité pour chaque note (formule SM-2).
  it.each<[Quality, number]>([
    [5, 2.6],
    [4, 2.5],
    [3, 2.36],
    [2, 2.18],
    [1, 1.96],
    [0, 1.7],
  ])('note %i : 2.5 devient %f', (quality, expected) => {
    expect(nextEasiness(2.5, quality)).toBe(expected);
  });

  it('ne descend jamais sous 1.3', () => {
    expect(nextEasiness(1.4, 0)).toBe(MIN_EASINESS);
    expect(nextEasiness(MIN_EASINESS, 0)).toBe(MIN_EASINESS);
  });

  it('n’a pas de plafond', () => {
    expect(nextEasiness(3.0, 5)).toBe(3.1);
  });
});

describe('review : bonnes réponses', () => {
  it('1re réussite : revient dans 1 jour', () => {
    const next = review(initialState(TODAY), 4, TODAY);
    expect(next).toEqual({ easiness: 2.5, intervalDays: 1, repetitions: 1, dueDate: '2026-12-14' });
  });

  it('2e réussite : revient dans 6 jours', () => {
    const s1 = review(initialState(TODAY), 4, TODAY);
    const s2 = review(s1, 4, '2026-12-14');
    expect(s2).toEqual({ easiness: 2.5, intervalDays: 6, repetitions: 2, dueDate: '2026-12-20' });
  });

  it('ensuite : intervalle précédent x facteur de facilité', () => {
    const s3 = review({ easiness: 2.5, intervalDays: 6, repetitions: 2, dueDate: TODAY }, 4, TODAY);
    expect(s3.intervalDays).toBe(15); // 6 x 2.5
    expect(s3.repetitions).toBe(3);
    expect(s3.dueDate).toBe('2026-12-28');
  });

  it('arrondit l’intervalle au jour le plus proche', () => {
    const s = review({ easiness: 2.36, intervalDays: 6, repetitions: 2, dueDate: TODAY }, 3, TODAY);
    expect(s.intervalDays).toBe(14); // 6 x 2.36 = 14.16
  });

  it('suit la séquence attendue sur 5 réponses parfaites', () => {
    let state: SrsState = initialState(TODAY);
    let day = TODAY;
    const intervals: number[] = [];
    for (let i = 0; i < 5; i++) {
      state = review(state, 5, day);
      intervals.push(state.intervalDays);
      day = state.dueDate;
    }
    // Chaque intervalle = précédent x EF d'avant la note (l'EF monte de 0.1 à chaque 5) :
    // 1, 6, 6 x 2.7 = 16.2 -> 16, 16 x 2.8 = 44.8 -> 45, 45 x 2.9 = 130.5 -> 131.
    expect(intervals).toEqual([1, 6, 16, 45, 131]);
    expect(state.easiness).toBe(3.0);
  });

  it('une note de 3 réussit mais fait baisser la facilité', () => {
    const next = review(initialState(TODAY), 3, TODAY);
    expect(next.repetitions).toBe(1);
    expect(next.intervalDays).toBe(1);
    expect(next.easiness).toBe(2.36);
  });
});

describe('review : mauvaises réponses', () => {
  const mature: SrsState = { easiness: 2.5, intervalDays: 40, repetitions: 5, dueDate: TODAY };

  it.each<Quality>([0, 1, 2])('note %i : la carte repart de zéro et revient demain', (quality) => {
    const next = review(mature, quality, TODAY);
    expect(next.repetitions).toBe(0);
    expect(next.intervalDays).toBe(1);
    expect(next.dueDate).toBe('2026-12-14');
  });

  it('un échec fait aussi baisser la facilité', () => {
    expect(review(mature, 0, TODAY).easiness).toBe(1.7);
  });

  it('après un échec, la séquence reprend à 1 puis 6 jours', () => {
    const failed = review(mature, 1, TODAY);
    const again1 = review(failed, 4, failed.dueDate);
    const again2 = review(again1, 4, again1.dueDate);
    expect([again1.intervalDays, again2.intervalDays]).toEqual([1, 6]);
  });
});

describe('review : propriétés générales', () => {
  it('ne modifie pas l’état reçu (fonction pure)', () => {
    const state = initialState(TODAY);
    const copy = { ...state };
    review(state, 5, TODAY);
    expect(state).toEqual(copy);
  });

  it('calcule la date à partir du jour de révision, même en retard', () => {
    // Carte prévue le 13, révisée le 20 : la prochaine date part du 20.
    const s = review({ easiness: 2.5, intervalDays: 1, repetitions: 1, dueDate: TODAY }, 4, '2026-12-20');
    expect(s.dueDate).toBe('2026-12-26');
  });

  it('refuse une note hors de 0..5', () => {
    const state = initialState(TODAY);
    expect(() => review(state, 6 as Quality, TODAY)).toThrow(RangeError);
    expect(() => review(state, -1 as Quality, TODAY)).toThrow(RangeError);
    expect(() => review(state, 3.5 as Quality, TODAY)).toThrow(RangeError);
  });

  it('refuse une date mal formée', () => {
    expect(() => review(initialState(TODAY), 4, '13/12/2026')).toThrow(RangeError);
    expect(() => review(initialState(TODAY), 4, '2026-02-30')).toThrow(RangeError);
  });

  it('enchaîne correctement les dates autour des changements d’heure', () => {
    // 2e réussite le 27 mars : +6 jours enjambe le passage à l'heure d'été (29 mars).
    const s1: SrsState = { easiness: 2.5, intervalDays: 1, repetitions: 1, dueDate: '2026-03-27' };
    expect(review(s1, 4, '2026-03-27').dueDate).toBe('2026-04-02');
    // Même chose fin octobre avec le passage à l'heure d'hiver (25 octobre).
    const s2: SrsState = { ...s1, dueDate: '2026-10-22' };
    expect(review(s2, 4, '2026-10-22').dueDate).toBe('2026-10-28');
  });
});

describe('isDue', () => {
  const state: SrsState = { easiness: 2.5, intervalDays: 6, repetitions: 2, dueDate: TODAY };

  it('vrai le jour prévu et en retard', () => {
    expect(isDue(state, TODAY)).toBe(true);
    expect(isDue(state, '2026-12-20')).toBe(true);
  });

  it('faux avant la date prévue', () => {
    expect(isDue(state, '2026-12-12')).toBe(false);
  });
});
