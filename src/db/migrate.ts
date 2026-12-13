import type { SQLiteDatabase } from 'expo-sqlite';

import { MIGRATIONS } from './schema';

/**
 * Appelée une fois au lancement par <SQLiteProvider onInit={migrate}>.
 * Applique les migrations que la base n'a pas encore.
 */
export async function migrate(db: SQLiteDatabase): Promise<void> {
  await db.execAsync('PRAGMA foreign_keys = ON;');
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  const current = row?.user_version ?? 0;

  for (let v = current; v < MIGRATIONS.length; v++) {
    await db.withTransactionAsync(async () => {
      await db.execAsync(MIGRATIONS[v]);
      await db.execAsync(`PRAGMA user_version = ${v + 1}`);
    });
  }
  // TODO (PR synchro du contenu, #11) : upsert de src/content/*.json dans
  // stories et cards à chaque lancement, via storyToRow / cardToRow (src/db/rows.ts).
}
