import { Link } from 'expo-router';
import { StyleSheet, Text } from 'react-native';

import { Screen } from '@/components/Screen';

/** Accueil : streak + bouton pour lancer la session du jour. */
export default function HomeScreen() {
  return (
    <Screen>
      <Text style={styles.title}>Culture G</Text>
      {/* TODO (PR streak) : afficher la vraie streak */}
      <Text>Streak : 0 jour</Text>
      <Link href="/session" style={styles.button}>
        Commencer la session
      </Link>
      <Link href="/settings">Réglages</Link>
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 32, fontWeight: '700' },
  button: {
    backgroundColor: '#1f4fd1',
    color: '#fff',
    padding: 16,
    borderRadius: 12,
    textAlign: 'center',
    fontWeight: '600',
  },
});
