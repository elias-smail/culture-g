import { requireOptionalNativeModule } from 'expo';
import type { ReactNode } from 'react';

import { DATABASE_NAME } from './constants';
import { initDatabase } from './init';

/**
 * true si le module natif SQLite est présent dans l'app qui fait tourner le JS.
 *
 * Pourquoi ce test : certaines versions d'Expo Go (SDK 58) n'embarquent pas
 * le module natif ExpoSQLite. Importer expo-sqlite fait alors planter l'app
 * dès le démarrage. En vérifiant d'abord, l'app démarre quand même, et on
 * affiche un avertissement. Dans un development build, SQLite est toujours là.
 */
export const isSQLiteAvailable = requireOptionalNativeModule('ExpoSQLite') != null;

/** Ouvre la base, lance les migrations puis la synchro du contenu, si SQLite est disponible. */
export function DatabaseProvider({ children }: { children: ReactNode }) {
  if (!isSQLiteAvailable) {
    return <>{children}</>;
  }
  // require() au lieu d'un import en haut du fichier : le module n'est chargé
  // que si on sait qu'il existe côté natif.
  const { SQLiteProvider } = require('expo-sqlite') as typeof import('expo-sqlite');
  return (
    <SQLiteProvider databaseName={DATABASE_NAME} onInit={initDatabase}>
      {children}
    </SQLiteProvider>
  );
}
