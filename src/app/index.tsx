import { Link, router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { LumiSays } from '@/components/Lumi';
import { Screen } from '@/components/Screen';
import { isSQLiteAvailable } from '@/db';
import { colors, fonts, radius } from '@/theme';

/**
 * Accueil PROVISOIRE : juste de quoi lancer la session.
 * Le vrai accueil de #13 (streak, carte du récit du jour, états
 * « à faire / en cours / fait ») viendra avec la PR streak.
 */
export default function HomeScreen() {
  return (
    <Screen style={styles.root}>
      <View style={styles.top}>
        <AppText variant="title">Culture G</AppText>
        <Link href="/settings" asChild>
          <Pressable hitSlop={12} accessibilityLabel="Réglages">
            <AppText style={styles.gear}>⚙</AppText>
          </Pressable>
        </Link>
      </View>

      {!isSQLiteAvailable && (
        <AppText style={styles.warning}>
          SQLite n'est pas disponible dans cette version d'Expo Go : rien ne sera enregistré.
          Utilise le development build (voir README).
        </AppText>
      )}

      <Animated.View entering={FadeInDown.springify()} style={styles.hero}>
        <LumiSays text="Salut ! Prêt pour ton récit du jour ?" size={110} />
      </Animated.View>

      <Button label="Commencer" onPress={() => router.push('/session')} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  root: { justifyContent: 'space-between' },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  gear: { fontFamily: fonts.bodyBold, fontSize: 26, color: colors.inkSoft },
  hero: { flex: 1, justifyContent: 'center' },
  warning: {
    backgroundColor: colors.card,
    color: colors.sun,
    padding: 12,
    borderRadius: radius.sm,
  },
});
