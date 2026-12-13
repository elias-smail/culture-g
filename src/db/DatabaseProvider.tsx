import type { ReactNode } from 'react';

import { DATABASE_NAME } from './constants';
import { initDatabase } from './init';
import { getSQLiteStatus } from './sqliteStatus';

/** Ouvre la base, lance les migrations puis la synchro du contenu, si SQLite est disponible. */
export function DatabaseProvider({ children }: { children: ReactNode }) {
  if (!getSQLiteStatus().ok) {
    return <>{children}</>;
  }
  // require() au lieu d'un import en haut du fichier : le module n'est chargé
  // que si on sait que son module natif existe (voir sqliteStatus.ts).
  const { SQLiteProvider } = require('expo-sqlite') as typeof import('expo-sqlite');
  return (
    <SQLiteProvider databaseName={DATABASE_NAME} onInit={initDatabase}>
      {children}
    </SQLiteProvider>
  );
}
