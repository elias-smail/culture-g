import * as Haptics from 'expo-haptics';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { colors, fonts, radius } from '@/theme';

import { AppText } from './AppText';

type Tone = 'coral' | 'pine' | 'card' | 'mint' | 'orange';

const TONES: Record<Tone, { bg: string; shadow: string; ink: string }> = {
  coral: { bg: colors.coral, shadow: colors.coralShadow, ink: '#fff' },
  pine: { bg: colors.pine, shadow: colors.pineShadow, ink: '#fff' },
  card: { bg: colors.card, shadow: colors.line, ink: colors.ink },
  mint: { bg: colors.mint, shadow: colors.mintShadow, ink: '#fff' },
  orange: { bg: colors.orange, shadow: colors.orangeShadow, ink: '#fff' },
};

const SHADOW = 5;

/**
 * Bouton « en relief » de la maquette : une ombre dure en dessous, et quand
 * on appuie, le bouton descend de quelques pixels (comme une vraie touche).
 *
 * L'animation tourne avec Reanimated : `pressed` est une « shared value »,
 * une valeur qui vit côté natif (thread UI). Le style qui en dépend est
 * recalculé là-bas à chaque image, sans repasser par React : c'est fluide
 * même si le JS est occupé.
 */
export function Button({
  label,
  sublabel,
  onPress,
  tone = 'coral',
  disabled,
  compact,
  style,
  children,
}: {
  label?: string;
  sublabel?: string;
  onPress: () => void;
  tone?: Tone;
  disabled?: boolean;
  /** Version resserrée, pour 4 boutons sur une ligne. */
  compact?: boolean;
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
}) {
  const t = TONES[tone];
  const pressed = useSharedValue(0);
  // La face du bouton est remontée de SHADOW pixels au-dessus d'un fond plus
  // foncé (l'« ombre dure ») ; en appuyant, elle redescend presque à plat.
  const animated = useAnimatedStyle(() => ({
    transform: [{ translateY: -SHADOW + pressed.value * (SHADOW - 1) }],
  }));

  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPressIn={() => {
        pressed.value = withSpring(1, { duration: 120 });
        Haptics.selectionAsync().catch(() => {});
      }}
      onPressOut={() => {
        pressed.value = withSpring(0, { duration: 200 });
      }}
      onPress={onPress}
      style={[styles.wrap, { backgroundColor: t.shadow, opacity: disabled ? 0.5 : 1 }, style]}
    >
      <Animated.View
        style={[styles.button, compact && styles.compact, { backgroundColor: t.bg }, animated]}
      >
        {children ?? (
          <>
            <AppText
              numberOfLines={1}
              adjustsFontSizeToFit
              style={[styles.label, compact && styles.compactLabel, { color: t.ink }]}
            >{label}</AppText>
            {sublabel ? (
              <AppText numberOfLines={1} adjustsFontSizeToFit style={[styles.sublabel, { color: t.ink }]}>
                {sublabel}
              </AppText>
            ) : null}
          </>
        )}
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: { marginTop: SHADOW, borderRadius: radius.md },
  button: {
    minHeight: 54,
    borderRadius: radius.md,
    paddingHorizontal: 16,
    paddingVertical: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: { fontFamily: fonts.titleBold, fontSize: 19, lineHeight: 24, textAlign: 'center' },
  compact: { paddingHorizontal: 4 },
  compactLabel: { fontSize: 16, lineHeight: 20 },
  sublabel: { fontFamily: fonts.bodySemi, fontSize: 12, lineHeight: 16, opacity: 0.85 },
});
