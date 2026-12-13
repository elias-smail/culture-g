import { useEffect, useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  FadeIn,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { AppText } from '@/components/AppText';
import { colors, fonts, radius } from '@/theme';
import type { Card } from '@/types/content';

import { qcmOptions } from '../queue';

type OptionState = 'idle' | 'ok' | 'ko' | 'dim';

/**
 * QCM (#5) : la question, puis 4 propositions. Une fois qu'on a choisi :
 * la bonne réponse passe en vert et « saute », la mauvaise (si c'est elle
 * qu'on a choisie) passe en corail et tremble, les autres s'estompent.
 */
export function QcmCard({
  card,
  picked,
  onPick,
}: {
  card: Card;
  picked: string | null;
  onPick: (option: string, correct: boolean) => void;
}) {
  const options = useMemo(() => qcmOptions(card), [card]);

  const stateOf = (option: string): OptionState => {
    if (picked === null) return 'idle';
    if (option === card.answer) return 'ok';
    if (option === picked) return 'ko';
    return 'dim';
  };

  return (
    <View style={styles.root}>
      <View style={styles.question}>
        <AppText variant="heading">{card.question}</AppText>
        {picked !== null && card.explanation ? (
          <Animated.View entering={FadeIn.duration(300)}>
            <AppText style={styles.explanation}>{card.explanation}</AppText>
          </Animated.View>
        ) : null}
      </View>
      <View style={styles.options}>
        {options.map((option) => (
          <Option
            key={option}
            label={option}
            state={stateOf(option)}
            disabled={picked !== null}
            onPress={() => onPick(option, option === card.answer)}
          />
        ))}
      </View>
    </View>
  );
}

const LOOK: Record<OptionState, { bg: string; border: string; ink: string; opacity: number }> = {
  idle: { bg: colors.card, border: colors.line, ink: colors.ink, opacity: 1 },
  ok: { bg: colors.mint, border: colors.mint, ink: '#fff', opacity: 1 },
  ko: { bg: colors.coral, border: colors.coral, ink: '#fff', opacity: 1 },
  dim: { bg: colors.card, border: colors.line, ink: colors.ink, opacity: 0.45 },
};

function Option({
  label,
  state,
  disabled,
  onPress,
}: {
  label: string;
  state: OptionState;
  disabled: boolean;
  onPress: () => void;
}) {
  const scale = useSharedValue(1);
  const shake = useSharedValue(0);

  useEffect(() => {
    if (state === 'ok') {
      // « Pop » : on grossit un peu puis on revient, avec un rebond.
      scale.value = withSequence(withTiming(1.06, { duration: 140 }), withSpring(1, { damping: 6 }));
    } else if (state === 'ko') {
      // Tremblement : gauche, droite, gauche, droite, centre.
      shake.value = withSequence(
        ...[-8, 8, -6, 6, 0].map((x) => withTiming(x, { duration: 60 })),
      );
    }
  }, [state, scale, shake]);

  const look = LOOK[state];
  // Seuls le mouvement et l'opacité sont animés ; les couleurs changent d'un coup.
  const animated = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }, { translateX: shake.value }],
    opacity: withTiming(look.opacity, { duration: 200 }),
  }));

  return (
    <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button">
      <Animated.View
        style={[styles.option, { backgroundColor: look.bg, borderColor: look.border }, animated]}
      >
        <AppText style={[styles.optionText, { color: look.ink }]}>{label}</AppText>
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { gap: 14 },
  question: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    padding: 20,
    gap: 10,
    borderBottomWidth: 5,
    borderBottomColor: colors.line,
  },
  explanation: { fontSize: 15, lineHeight: 22, color: colors.inkSoft },
  options: { gap: 10 },
  option: {
    minHeight: 54,
    borderRadius: radius.md,
    borderWidth: 2,
    paddingVertical: 10,
    paddingHorizontal: 16,
    justifyContent: 'center',
  },
  optionText: { fontFamily: fonts.bodyBold, fontSize: 17, lineHeight: 23 },
});
