import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  FadeInDown,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import type { Quality } from '@/features/srs/sm2';
import { colors, fonts, radius } from '@/theme';
import type { Card } from '@/types/content';

import { FLIP_GRADES } from '../queue';

const GRADE_TONE = { 1: 'coral', 3: 'orange', 4: 'mint', 5: 'pine' } as const;

/**
 * Carte à retourner (#5) : on lit la question, on cherche dans sa tête,
 * « Voir la réponse » fait pivoter la carte en 3D, puis on s'auto-évalue
 * avec 4 boutons (Raté 1, Difficile 3, Bien 4, Facile 5).
 *
 * Le retournement : une seule valeur `angle` (0 -> 180 degrés). Le recto
 * tourne de 0 à 180, le verso de 180 à 360 ; chacun est caché quand il est
 * « de dos » (opacité coupée à 90 degrés, plus fiable sur Android que
 * backfaceVisibility seul).
 */
export function FlipCard({
  card,
  graded,
  onGrade,
}: {
  card: Card;
  graded: boolean;
  onGrade: (quality: Quality) => void;
}) {
  const [revealed, setRevealed] = useState(false);
  const angle = useSharedValue(0);

  useEffect(() => {
    angle.value = withSpring(revealed ? 180 : 0, { damping: 13, stiffness: 90 });
  }, [revealed, angle]);

  const front = useAnimatedStyle(() => ({
    opacity: angle.value < 90 ? 1 : 0,
    transform: [{ perspective: 1200 }, { rotateY: `${interpolate(angle.value, [0, 180], [0, 180])}deg` }],
  }));
  const back = useAnimatedStyle(() => ({
    opacity: angle.value >= 90 ? 1 : 0,
    transform: [{ perspective: 1200 }, { rotateY: `${interpolate(angle.value, [0, 180], [180, 360])}deg` }],
  }));

  return (
    <View style={styles.root}>
      <View style={styles.scene}>
        <Animated.View style={[styles.face, styles.front, front]}>
          <AppText variant="heading">{card.question}</AppText>
        </Animated.View>
        <Animated.View style={[styles.face, styles.back, back]} pointerEvents="none">
          <AppText style={styles.backQuestion}>{card.question}</AppText>
          <AppText style={styles.answer}>{card.answer}</AppText>
          {card.explanation ? <AppText style={styles.explanation}>{card.explanation}</AppText> : null}
        </Animated.View>
      </View>
      {!revealed ? (
        <Button label="Voir la réponse" tone="pine" onPress={() => setRevealed(true)} />
      ) : !graded ? (
        <Animated.View entering={FadeInDown.springify().damping(14)} style={styles.grades}>
          {FLIP_GRADES.map((g) => (
            <Button
              key={g.quality}
              label={g.label}
              sublabel={g.hint}
              tone={GRADE_TONE[g.quality as keyof typeof GRADE_TONE]}
              onPress={() => onGrade(g.quality)}
              compact
              style={styles.grade}
            />
          ))}
        </Animated.View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 14 },
  scene: { minHeight: 260 },
  face: {
    ...StyleSheet.absoluteFill,
    borderRadius: radius.lg,
    padding: 20,
    justifyContent: 'center',
    backfaceVisibility: 'hidden',
    borderBottomWidth: 5,
  },
  front: { backgroundColor: colors.card, borderBottomColor: colors.line },
  back: { backgroundColor: colors.pine, borderBottomColor: colors.pineShadow, gap: 8 },
  backQuestion: { fontSize: 14, lineHeight: 20, color: colors.inkSoft },
  answer: { fontFamily: fonts.title, fontSize: 28, lineHeight: 34, color: colors.sun },
  explanation: { fontSize: 15, lineHeight: 22 },
  grades: { flexDirection: 'row', gap: 8 },
  grade: { flex: 1 },
});
