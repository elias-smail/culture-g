import type { SQLiteDatabase } from 'expo-sqlite';

import { loadBundledContent } from '@/content';

import { migrate } from './migrate';
import { syncContent } from './syncContent';

/**
 * Appelée une fois au lancement par <SQLiteProvider onInit={initDatabase}>.
 *
 *   1. migrate : met la STRUCTURE de la base à jour (tables, colonnes).
 *   2. syncContent : recopie le CONTENU embarqué (récits, cartes) dedans.
 *
 * L'ordre compte : la synchro écrit dans des tables que la migration crée.
 * Tout ça se passe avant que le premier écran lise la base, et personne
 * d'autre n'écrit à ce moment-là : withTransactionAsync suffit (pas besoin
 * de la version « exclusive » d'expo-sqlite).
 */
export async function initDatabase(db: SQLiteDatabase): Promise<void> {
  await migrate(db);
  await syncContent(db, loadBundledContent());
}
