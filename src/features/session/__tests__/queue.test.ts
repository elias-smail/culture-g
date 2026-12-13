import { describe, expect, it } from '@jest/globals';

import fixture from '@/content/__fixtures__/exemple-1789.json';
import { initialState, review } from '@/features/srs/sm2';
import type { Card } from '@/types/content';

import { advanceQueue, modeFor, qcmOptions, qcmQuality, splitBold } from '../queue';
import type { QueueItem } from '../types';

const DAY = '2026-12-13';
const cards = fixture.cards as Card[];
const item = (card: Card, extra: Partial<QueueItem> = {}): QueueItem => ({
  card,
  srs: initialState(DAY),
  isNew: true,
  isRetry: false,
  ...extra,
});

describe('modeFor', () => {
  it('QCM pour une carte neuve, retourner après une réussite', () => {
    expect(modeFor(item(cards[0]))).toBe('qcm');
    expect(modeFor(item(cards[0], { srs: review(initialState(DAY), 4, DAY) }))).toBe('flip');
  });
});

describe('qcmQuality', () => {
  it('juste = 4, faux = 1 (#5)', () => {
    expect(qcmQuality(true)).toBe(4);
    expect(qcmQuality(false)).toBe(1);
  });
});

describe('advanceQueue', () => {
  const queue = [item(cards[0]), item(cards[1])];

  it('retire la carte réussie', () => {
    const next = advanceQueue(queue, 4, review(queue[0].srs, 4, DAY));
    expect(next.map((i) => i.card.id)).toEqual([cards[1].id]);
  });

  it('renvoie la carte ratée en fin de file, en repassage et en QCM', () => {
    const after = review(queue[0].srs, 1, DAY);
    const next = advanceQueue(queue, 1, after);
    expect(next.map((i) => i.card.id)).toEqual([cards[1].id, cards[0].id]);
    expect(next[1].isRetry).toBe(true);
    expect(modeFor(next[1])).toBe('qcm');
  });

  it('ne fait rien sur une file vide', () => {
    expect(advanceQueue([], 4, initialState(DAY))).toEqual([]);
  });
});

describe('qcmOptions', () => {
  it('donne la bonne réponse et les 3 distracteurs, toujours dans le même ordre', () => {
    const options = qcmOptions(cards[0]);
    expect([...options].sort()).toEqual([cards[0].answer, ...cards[0].distractors].sort());
    expect(qcmOptions(cards[0])).toEqual(options);
  });

  it("ne met pas toujours la bonne réponse en premier", () => {
    const positions = cards.map((c) => qcmOptions(c).indexOf(c.answer));
    expect(new Set(positions).size).toBeGreaterThan(1);
  });
});

describe('splitBold', () => {
  it('isole les passages en gras', () => {
    expect(splitBold('Le **14 juillet** est férié.')).toEqual([
      { text: 'Le ', bold: false },
      { text: '14 juillet', bold: true },
      { text: ' est férié.', bold: false },
    ]);
  });

  it('gère un texte sans gras', () => {
    expect(splitBold('Rien ici')).toEqual([{ text: 'Rien ici', bold: false }]);
  });
});
