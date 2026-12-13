import type { SQLiteDatabase } from 'expo-sqlite';

import { isSQLiteAvailable } from './DatabaseProvider';

/**
 * La base ouverte par <DatabaseProvider>, ou null si SQLite n'est pas
 * disponible dans cette app (voir isSQLiteAvailable).
 *
 * Appeler un hook dans un `if` est normalement interdit, mais ici la
 * condition est une constante fixée au démarrage : elle ne change jamais
 * d'un rendu à l'autre, donc l'ordre des hooks reste toujours le même.
 */
export function useDb(): SQLiteDatabase | null {
  if (!isSQLiteAvailable) return null;
  const { useSQLiteContext } = require('expo-sqlite') as typeof import('expo-sqlite');
  return useSQLiteContext();
}
