import { Text } from 'react-native';

import { Screen } from '@/components/Screen';

/** Session : d'abord le mini-récit, puis les cartes du jour. */
export default function SessionScreen() {
  // TODO (PR session) : enchaîner les étapes définies dans features/session/types.ts
  return (
    <Screen>
      <Text>Ici : le mini-récit, puis les cartes du jour.</Text>
    </Screen>
  );
}
