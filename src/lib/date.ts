/**
 * Dates « calendrier » de l'app : un jour = une chaîne AAAA-MM-JJ (ex. "2026-12-13").
 *
 * Règle de l'app (décision du ticket streak #7) : « aujourd'hui », c'est la date
 * LOCALE du téléphone, celle que l'utilisateur voit sur son écran. Pas la date UTC.
 *
 * Pourquoi c'est important : à Paris en hiver on a 1 h d'avance sur UTC. Entre
 * minuit et 1 h du matin, la date UTC est encore celle de la veille. Si on
 * prenait `new Date().toISOString()` (qui donne l'heure UTC), l'app croirait être
 * hier : cartes du jour pas encore dues, streak comptée sur le mauvais jour.
 *
 * Deux temps bien distincts :
 * 1. Passer d'un instant (un objet Date) à un jour local : `toLocalIsoDate`.
 *    C'est le SEUL endroit qui touche au fuseau horaire.
 * 2. Faire des calculs sur des jours (ajouter n jours) : `addDays`. Là on
 *    manipule une date de calendrier, plus un instant, donc le fuseau n'a plus
 *    rien à faire dans l'histoire.
 */

/** Un jour au format AAAA-MM-JJ, sans heure ni fuseau. */
export type IsoDate = string;

/**
 * Jour local (AAAA-MM-JJ) correspondant à un instant donné, selon le fuseau
 * du téléphone. On lit getFullYear/getMonth/getDate, qui renvoient l'heure
 * locale, alors que toISOString() renverrait l'heure UTC.
 */
export function toLocalIsoDate(instant: Date): IsoDate {
  if (Number.isNaN(instant.getTime())) {
    throw new RangeError('Date invalide (Invalid Date)');
  }
  const y = instant.getFullYear();
  const m = instant.getMonth() + 1; // getMonth() compte les mois de 0 à 11
  const d = instant.getDate();
  return `${String(y).padStart(4, '0')}-${pad2(m)}-${pad2(d)}`;
}

/**
 * Le jour local d'aujourd'hui. Seule fonction du module qui lit l'horloge :
 * le reste reçoit la date en paramètre pour rester testable.
 */
export function todayLocal(): IsoDate {
  return toLocalIsoDate(new Date());
}

/**
 * Ajoute n jours (n peut être négatif) à une date AAAA-MM-JJ.
 *
 * On fait le calcul avec Date.UTC alors que la date est locale : ce n'est pas
 * une contradiction. Ici « 2026-03-28 » est une simple case du calendrier, pas
 * un instant. On a juste besoin d'une calculette de calendrier, et UTC en est
 * une parfaite car il n'a JAMAIS de changement d'heure : tous ses jours font
 * 24 h. Avec l'heure locale, le jour du passage à l'heure d'été fait 23 h et
 * celui du passage à l'heure d'hiver 25 h, ce qui fait facilement sauter ou
 * répéter une date si on additionne des millisecondes.
 */
export function addDays(isoDate: IsoDate, days: number): IsoDate {
  assertIsoDate(isoDate);
  if (!Number.isInteger(days)) {
    throw new RangeError(`Nombre de jours invalide : ${days} (attendu un entier)`);
  }
  const [y, m, d] = isoDate.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d + days));
  return date.toISOString().slice(0, 10);
}

/** Vérifie qu'une chaîne est une vraie date AAAA-MM-JJ (le 2026-02-30 est refusé). */
export function assertIsoDate(value: string): void {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new RangeError(`Date invalide : "${value}" (attendu AAAA-MM-JJ)`);
  }
  const [y, m, d] = value.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) {
    throw new RangeError(`Date inexistante : "${value}"`);
  }
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}
