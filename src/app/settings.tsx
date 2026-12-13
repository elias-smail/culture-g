import { AppText } from '@/components/AppText';
import { Screen } from '@/components/Screen';

/** Réglages : heure de la notification quotidienne. */
export default function SettingsScreen() {
  // TODO (PR notifications) : choisir l'heure du rappel avec expo-notifications
  return (
    <Screen>
      <AppText>Ici : l'heure du rappel quotidien.</AppText>
    </Screen>
  );
}
