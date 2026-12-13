import type { SQLiteDatabase } from 'expo-sqlite';

import { getSQLiteStatus } from './sqliteStatus';

/**
 * La base ouverte par <DatabaseProvider>, ou null si SQLite n'est pas
 * disponible dans cette app (voir sqliteStatus.ts).
 *
 * Appeler un hook dans un `if` est normalement interdit, mais ici la
 * condition est mémorisée au premier appel : elle ne change jamais d'un
 * rendu à l'autre, donc l'ordre des hooks reste toujours le même.
 */
export function useDb(): SQLiteDatabase | null {
  if (!getSQLiteStatus().ok) return null;
  const { useSQLiteContext } = require('expo-sqlite') as typeof import('expo-sqlite');
  return useSQLiteContext();
}
