import { Baloo2_700Bold, Baloo2_800ExtraBold } from '@expo-google-fonts/baloo-2';
import {
  Nunito_400Regular,
  Nunito_600SemiBold,
  Nunito_800ExtraBold,
} from '@expo-google-fonts/nunito';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { View } from 'react-native';

import { DatabaseProvider } from '@/db';
import { colors, fonts } from '@/theme';

/**
 * Layout racine : il enveloppe toute l'app.
 * - useFonts charge Baloo 2 et Nunito ; tant qu'elles ne sont pas prêtes on
 *   affiche un fond uni (sinon le texte « sauterait » d'une police à l'autre).
 * - DatabaseProvider ouvre la base SQLite et lance les migrations avant d'afficher les écrans.
 * - Stack = navigation "en pile" : chaque écran ouvert se pose au-dessus du précédent.
 *   La session et sa fin sont en plein écran (pas de barre de titre, #13).
 */
export default function RootLayout() {
  const [loaded, error] = useFonts({
    [fonts.title]: Baloo2_800ExtraBold,
    [fonts.titleBold]: Baloo2_700Bold,
    [fonts.body]: Nunito_400Regular,
    [fonts.bodySemi]: Nunito_600SemiBold,
    [fonts.bodyBold]: Nunito_800ExtraBold,
  });

  if (!loaded && !error) return <View style={{ flex: 1, backgroundColor: colors.bg }} />;

  return (
    <DatabaseProvider>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: colors.bgDeep },
          headerTintColor: colors.ink,
          headerTitleStyle: { fontFamily: fonts.titleBold },
          headerShadowVisible: false,
          contentStyle: { backgroundColor: colors.bg },
        }}
      >
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="session" options={{ headerShown: false, animation: 'slide_from_bottom' }} />
        <Stack.Screen name="fin" options={{ headerShown: false, gestureEnabled: false, animation: 'fade' }} />
        <Stack.Screen name="settings" options={{ title: 'Réglages' }} />
      </Stack>
    </DatabaseProvider>
  );
}
