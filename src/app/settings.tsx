import { Text } from 'react-native';

import { Screen } from '@/components/Screen';

/** Réglages : heure de la notification quotidienne. */
export default function SettingsScreen() {
  // TODO (PR notifications) : choisir l'heure du rappel avec expo-notifications
  return (
    <Screen>
      <Text>Ici : l'heure du rappel quotidien.</Text>
    </Screen>
  );
}
