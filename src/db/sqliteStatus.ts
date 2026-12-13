/**
 * SQLite est-il utilisable dans l'app qui fait tourner le JS ?
 *
 * Certaines versions d'Expo Go n'embarquent pas le module natif d'expo-sqlite.
 * Importer expo-sqlite plante alors au démarrage : on teste donc avant.
 *
 * Avant, on testait avec requireOptionalNativeModule('ExpoSQLite'), au moment
 * où le fichier était chargé (tout au début du lancement). Sur un vrai
 * téléphone, ce test a répondu « absent » alors que SQLite marchait : faux
 * négatif. Maintenant :
 *   - on fait le VRAI test : charger expo-sqlite. S'il se charge, c'est bon ;
 *     s'il lève une erreur, on garde son message pour l'afficher ;
 *   - on le fait le plus tard possible (au premier appel, pendant le rendu),
 *     plus au chargement du fichier ;
 *   - le résultat est mémorisé : on ne teste qu'une fois.
 */
export type SQLiteStatus = { ok: true } | { ok: false; reason: string };

let cached: SQLiteStatus | undefined;

export function getSQLiteStatus(): SQLiteStatus {
  if (cached) return cached;
  try {
    const sqlite = require('expo-sqlite') as typeof import('expo-sqlite');
    cached =
      typeof sqlite.SQLiteProvider === 'function'
        ? { ok: true }
        : { ok: false, reason: 'expo-sqlite chargé, mais SQLiteProvider introuvable' };
  } catch (error) {
    cached = { ok: false, reason: error instanceof Error ? error.message : String(error) };
    console.warn(`[culture-g] SQLite indisponible : ${cached.reason}`);
  }
  return cached;
}
