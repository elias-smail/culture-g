import { requireOptionalNativeModule } from 'expo';

/**
 * SQLite est-il utilisable dans l'app qui fait tourner le JS ?
 *
 * Certaines versions d'Expo Go (SDK 58) n'embarquent pas le module natif
 * d'expo-sqlite (« ExpoSQLite »). Importer expo-sqlite lève alors une erreur
 * dès son chargement. Pire : en mode développement, cette erreur s'affiche
 * en plein écran même si on l'attrape avec try/catch (l'écran rouge « Uncaught
 * Error »), donc on ne tente PAS l'import pour tester.
 *
 * On demande simplement au pont natif si le module existe, avec
 * requireOptionalNativeModule, qui renvoie null au lieu de lever une erreur.
 * Le test est fait au premier appel (pendant le rendu) et mémorisé. Si le
 * module manque, la solution est le development build (voir README).
 */
export type SQLiteStatus = { ok: true } | { ok: false; reason: string };

let cached: SQLiteStatus | undefined;

export function getSQLiteStatus(): SQLiteStatus {
  if (!cached) {
    cached =
      requireOptionalNativeModule('ExpoSQLite') != null
        ? { ok: true }
        : {
            ok: false,
            reason:
              "le module natif ExpoSQLite est absent de cette app. Utilise le development build (voir README).",
          };
  }
  return cached;
}
