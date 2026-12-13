import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { DatabaseProvider } from '@/db';

/**
 * Layout racine : il enveloppe toute l'app.
 * - DatabaseProvider ouvre la base SQLite et lance les migrations avant d'afficher les écrans.
 * - Stack = navigation "en pile" : chaque écran ouvert se pose au-dessus du précédent.
 */
export default function RootLayout() {
  return (
    <DatabaseProvider>
      <StatusBar style="dark" />
      <Stack>
        <Stack.Screen name="index" options={{ title: 'Culture G' }} />
        <Stack.Screen name="session" options={{ title: 'Session du jour' }} />
        <Stack.Screen name="settings" options={{ title: 'Réglages' }} />
      </Stack>
    </DatabaseProvider>
  );
}
