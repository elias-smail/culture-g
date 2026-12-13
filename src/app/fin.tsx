import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInUp, ZoomIn } from 'react-native-reanimated';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Lumi } from '@/components/Lumi';
import { Screen } from '@/components/Screen';
import { useDb } from '@/db';
import { loadDayStats } from '@/features/session/repository';
import type { DayStats } from '@/features/session/types';
import { colors, fonts, radius } from '@/theme';

type Etat = 'done' | 'already' | 'empty';

const TEXTS: Record<Etat, { title: string; subtitle: string }> = {
  done: { title: 'Session terminée !', subtitle: 'Journée validée, ta flamme grandit.' },
  already: { title: 'Déjà fait pour aujourd’hui', subtitle: 'Reviens demain pour un nouveau récit.' },
  empty: {
    title: 'Rien à réviser aujourd’hui',
    subtitle: 'Tu as tout découvert : de nouveaux récits arriveront dans une prochaine version.',
  },
};

/**
 * Fin de session (#13) : Lumi qui saute, la flamme, et trois chiffres
 * (notions nouvelles, révisions, réussies du premier coup), lus dans le
 * journal des réponses du jour.
 */
export default function FinScreen() {
  const { jour, etat: rawEtat } = useLocalSearchParams<{ jour: string; etat: string }>();
  const etat: Etat = rawEtat === 'already' || rawEtat === 'empty' ? rawEtat : 'done';
  const db = useDb();
  const [stats, setStats] = useState<DayStats | null>(null);
  // Lumi saute plusieurs fois : on relance sa réaction toutes les 1,6 s.
  const [jump, setJump] = useState(0);

  useEffect(() => {
    if (db && jour && etat !== 'empty') loadDayStats(db, jour).then(setStats).catch(() => {});
  }, [db, jour, etat]);

  useEffect(() => {
    if (etat !== 'done') return;
    const timer = setInterval(() => setJump((n) => (n < 3 ? n + 1 : n)), 1600);
    return () => clearInterval(timer);
  }, [etat]);

  const text = TEXTS[etat];
  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

  return (
    <Screen style={styles.root}>
      <View style={styles.hero}>
        <Lumi mood={etat === 'done' ? 'content' : 'endormi'} reaction={jump} size={130} />
        {etat === 'done' && (
          <Animated.View entering={ZoomIn.delay(400).springify()} style={styles.flame}>
            <AppText style={styles.flameText}>Flamme +1</AppText>
          </Animated.View>
        )}
        <Animated.View entering={FadeInUp.delay(150)}>
          <AppText variant="title" style={styles.center}>
            {text.title}
          </AppText>
          <AppText style={[styles.center, styles.subtitle]}>{text.subtitle}</AppText>
        </Animated.View>
      </View>

      {stats && (
        <View style={styles.stats}>
          <Stat value={stats.newCards} label="notions nouvelles" delay={500} />
          <Stat value={stats.reviews} label="révisions" delay={650} />
          <Stat value={stats.firstTry} label="réussies du 1er coup" delay={800} />
        </View>
      )}

      <Button label="Terminer" onPress={close} />
    </Screen>
  );
}

function Stat({ value, label, delay }: { value: number; label: string; delay: number }) {
  return (
    <Animated.View entering={ZoomIn.delay(delay).springify().damping(12)} style={styles.stat}>
      <AppText style={styles.statValue}>{value}</AppText>
      <AppText variant="small" style={styles.center}>
        {label}
      </AppText>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: { justifyContent: 'space-between' },
  hero: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 18 },
  center: { textAlign: 'center' },
  subtitle: { color: colors.inkSoft, marginTop: 6 },
  flame: {
    backgroundColor: colors.coral,
    borderRadius: radius.pill,
    paddingHorizontal: 16,
    paddingVertical: 4,
  },
  flameText: { fontFamily: fonts.titleBold, fontSize: 18, color: '#fff' },
  stats: { flexDirection: 'row', gap: 10 },
  stat: {
    flex: 1,
    backgroundColor: colors.card,
    borderRadius: radius.md,
    padding: 12,
    alignItems: 'center',
    gap: 2,
  },
  statValue: { fontFamily: fonts.title, fontSize: 34, lineHeight: 40, color: colors.sun },
});
