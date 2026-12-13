import { describe, expect, it } from '@jest/globals';

import type { Card, Story } from '@/types/content';

import fixture from '../__fixtures__/exemple-1789.json';
import { findContentErrors, loadBundledContent, type ContentBundle } from '../index';

function content(): ContentBundle {
  const copy = structuredClone(fixture);
  return { stories: copy.stories as Story[], cards: copy.cards as Card[] };
}

describe('findContentErrors', () => {
  it("ne trouve rien à redire à l'exemple de référence", () => {
    expect(findContentErrors(content())).toEqual([]);
  });

  it('signale les id mal formés ou en double', () => {
    const c = content();
    c.stories[0].id = 'Histoire-1';
    c.cards[1].id = c.cards[0].id;
    expect(findContentErrors(c)).toEqual(
      expect.arrayContaining([
        'id de récit mal formé : Histoire-1',
        'id de carte en double : histoire-001-1',
      ]),
    );
  });

  it('signale les liens cassés entre récits et cartes', () => {
    const c = content();
    c.cards[0].storyId = 'geo-001';
    c.stories[0].segments[3].cardId = 'histoire-001-9';
    expect(findContentErrors(c)).toEqual(
      expect.arrayContaining([
        'la carte histoire-001-1 pointe vers un récit inconnu (geo-001)',
        'le récit histoire-001 pointe vers une carte inconnue (histoire-001-9)',
      ]),
    );
  });
});

describe('contenu embarqué dans l’app', () => {
  it('est cohérent (ce test casse si un JSON commité est abîmé)', () => {
    const bundled = loadBundledContent();
    expect(bundled.stories.length).toBeGreaterThan(0);
    expect(findContentErrors(bundled)).toEqual([]);
  });

  it("contient le récit d'exemple sur l'été 1789", () => {
    const bundled = loadBundledContent();
    expect(bundled.stories.map((s) => s.id)).toContain('histoire-001');
    expect(bundled.cards.filter((c) => c.storyId === 'histoire-001')).toHaveLength(4);
  });
});
