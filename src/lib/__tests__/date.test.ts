import { describe, expect, it } from '@jest/globals';
import { addDays, assertIsoDate, toLocalIsoDate, todayLocal } from '../date';

// Les tests tournent en Europe/Paris (voir jest.global-setup.js).
// Les instants ci-dessous sont écrits en UTC (le "Z" final) pour qu'on sache
// exactement quelle heure il est à Paris à ce moment-là.

describe('fuseau des tests', () => {
  it('est bien Europe/Paris (sinon les tests suivants ne prouvent rien)', () => {
    // getTimezoneOffset renvoie UTC - local en minutes : -60 en hiver, -120 en été.
    expect(new Date('2026-12-13T12:00:00Z').getTimezoneOffset()).toBe(-60);
    expect(new Date('2026-07-01T12:00:00Z').getTimezoneOffset()).toBe(-120);
  });
});

describe('toLocalIsoDate', () => {
  it('donne le jour local, pas le jour UTC, entre minuit et 1 h', () => {
    // 23h30 UTC le 13 = 0h30 à Paris le 14.
    const instant = new Date('2026-12-13T23:30:00Z');
    expect(instant.toISOString().slice(0, 10)).toBe('2026-12-13'); // le piège UTC
    expect(toLocalIsoDate(instant)).toBe('2026-12-14'); // ce que voit l'utilisateur
  });

  it('change de jour à minuit pile, heure locale', () => {
    expect(toLocalIsoDate(new Date('2026-12-13T22:59:59Z'))).toBe('2026-12-13'); // 23:59:59
    expect(toLocalIsoDate(new Date('2026-12-13T23:00:00Z'))).toBe('2026-12-14'); // 00:00:00
  });

  it('suit l’heure d’été (UTC+2) : minuit local = 22 h UTC', () => {
    expect(toLocalIsoDate(new Date('2026-07-14T21:59:00Z'))).toBe('2026-07-14');
    expect(toLocalIsoDate(new Date('2026-07-14T22:01:00Z'))).toBe('2026-07-15');
  });

  it('gère la nuit du passage à l’heure d’été (29 mars 2026)', () => {
    // On passe de 2h à 3h du matin : le 29 ne dure que 23 h.
    expect(toLocalIsoDate(new Date('2026-03-28T23:30:00Z'))).toBe('2026-03-29'); // 0h30 (UTC+1)
    expect(toLocalIsoDate(new Date('2026-03-29T01:30:00Z'))).toBe('2026-03-29'); // 3h30 (UTC+2)
    expect(toLocalIsoDate(new Date('2026-03-29T21:59:00Z'))).toBe('2026-03-29'); // 23h59
    expect(toLocalIsoDate(new Date('2026-03-29T22:00:00Z'))).toBe('2026-03-30'); // minuit
  });

  it('gère la nuit du passage à l’heure d’hiver (25 octobre 2026)', () => {
    // On repasse de 3h à 2h du matin : le 25 dure 25 h.
    expect(toLocalIsoDate(new Date('2026-10-24T22:30:00Z'))).toBe('2026-10-25'); // 0h30 (UTC+2)
    expect(toLocalIsoDate(new Date('2026-10-25T00:30:00Z'))).toBe('2026-10-25'); // 2h30, 1re fois
    expect(toLocalIsoDate(new Date('2026-10-25T01:30:00Z'))).toBe('2026-10-25'); // 2h30, 2e fois
    expect(toLocalIsoDate(new Date('2026-10-25T22:59:00Z'))).toBe('2026-10-25'); // 23h59 (UTC+1)
    expect(toLocalIsoDate(new Date('2026-10-25T23:00:00Z'))).toBe('2026-10-26'); // minuit
  });

  it('complète les zéros (mois et jours à un chiffre)', () => {
    expect(toLocalIsoDate(new Date(2027, 0, 5, 12))).toBe('2027-01-05');
  });

  it('refuse une Invalid Date', () => {
    expect(() => toLocalIsoDate(new Date('pas une date'))).toThrow(RangeError);
  });
});

describe('todayLocal', () => {
  it('renvoie le jour local de l’horloge', () => {
    // On ne fige pas l'horloge : on compare juste avec un calcul fait à côté.
    // (Si le test tombe pile sur minuit, il peut échouer une fois : relance.)
    expect(todayLocal()).toBe(toLocalIsoDate(new Date()));
  });
});

describe('addDays', () => {
  it.each<[string, number, string]>([
    ['2026-12-31', 1, '2027-01-01'], // changement d'année
    ['2028-02-28', 1, '2028-02-29'], // année bissextile
    ['2027-02-28', 1, '2027-03-01'], // année non bissextile
    ['2026-03-28', 2, '2026-03-30'], // enjambe le passage à l'heure d'été
    ['2026-03-29', 1, '2026-03-30'], // part du jour de 23 h
    ['2026-10-24', 2, '2026-10-26'], // enjambe le passage à l'heure d'hiver
    ['2026-10-25', 1, '2026-10-26'], // part du jour de 25 h
    ['2026-12-13', 0, '2026-12-13'],
    ['2026-03-01', -1, '2026-02-28'], // en arrière
  ])('%s + %i jour(s) = %s', (date, days, expected) => {
    expect(addDays(date, days)).toBe(expected);
  });

  it('refuse un nombre de jours non entier', () => {
    expect(() => addDays('2026-12-13', 1.5)).toThrow(RangeError);
  });
});

describe('assertIsoDate', () => {
  it('accepte une vraie date', () => {
    expect(() => assertIsoDate('2028-02-29')).not.toThrow();
  });

  it.each(['13/12/2026', '2026-2-3', '2026-02-30', '2027-02-29', ''])('refuse "%s"', (value) => {
    expect(() => assertIsoDate(value)).toThrow(RangeError);
  });
});
