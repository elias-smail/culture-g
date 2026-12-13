/**
 * Le strict nécessaire dont la session a besoin pour parler à la base.
 *
 * Même idée que ContentDb (src/db/syncContent.ts) : le SQLiteDatabase
 * d'expo-sqlite a déjà ces méthodes, on le passe tel quel. Dans les tests,
 * un adaptateur autour de sql.js fait pareil sur l'ordi.
 */
export type SqlParam = string | number | null;

export interface SessionDb {
  getAllAsync<T>(source: string, params: SqlParam[]): Promise<T[]>;
  getFirstAsync<T>(source: string, params: SqlParam[]): Promise<T | null>;
  runAsync(source: string, params: SqlParam[]): Promise<{ changes: number }>;
  withTransactionAsync(task: () => Promise<void>): Promise<void>;
}
