import { Stack } from 'expo-router';
import { SQLiteProvider } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';

import { DATABASE_NAME, migrate } from '@/db';

/**
 * Layout racine : il enveloppe toute l'app.
 * - SQLiteProvider ouvre la base et lance les migrations avant d'afficher quoi que ce soit.
 * - Stack = navigation "en pile" : chaque écran ouvert se pose au-dessus du précédent.
 */
export default function RootLayout() {
  return (
    <SQLiteProvider databaseName={DATABASE_NAME} onInit={migrate}>
      <StatusBar style="dark" />
      <Stack>
        <Stack.Screen name="index" options={{ title: 'Culture G' }} />
        <Stack.Screen name="session" options={{ title: 'Session du jour' }} />
        <Stack.Screen name="settings" options={{ title: 'Réglages' }} />
      </Stack>
    </SQLiteProvider>
  );
}
