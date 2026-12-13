import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';

import { colors, fonts, radius } from '@/theme';

import { AppText } from './AppText';

/** Les 4 humeurs de Lumi (#13). */
export type LumiMood = 'neutre' | 'content' | 'triste' | 'endormi';

const INK = colors.inkDark;

/** Yeux et bouche selon l'humeur. Le reste (ampoule, culot) ne change pas. */
function Face({ mood }: { mood: LumiMood }) {
  switch (mood) {
    case 'content':
      return (
        <G>
          <Path d="M30 44q5-6 10 0M50 44q5-6 10 0" stroke={INK} strokeWidth={3.5} fill="none" strokeLinecap="round" />
          <Path d="M36 56q9 10 18 0" fill={colors.coral} stroke={INK} strokeWidth={3} strokeLinejoin="round" />
        </G>
      );
    case 'triste':
      return (
        <G>
          <Circle cx={35} cy={46} r={4} fill={INK} />
          <Circle cx={55} cy={46} r={4} fill={INK} />
          <Path d="M28 38l12 3M62 38l-12 3" stroke={INK} strokeWidth={3} strokeLinecap="round" />
          <Path d="M60 52q2 6 0 8q-3-2 0-8" fill="#6cc4ff" />
          <Path d="M37 61q8-6 16 0" stroke={INK} strokeWidth={3} fill="none" strokeLinecap="round" />
        </G>
      );
    case 'endormi':
      return (
        <G>
          <Path d="M30 46q5 4 10 0M50 46q5 4 10 0" stroke={INK} strokeWidth={3.5} fill="none" strokeLinecap="round" />
          <Circle cx={45} cy={59} r={3.5} fill={INK} />
        </G>
      );
    default:
      return (
        <G>
          <Circle cx={35} cy={45} r={5} fill={INK} />
          <Circle cx={55} cy={45} r={5} fill={INK} />
          <Circle cx={37} cy={43} r={1.6} fill="#fff" />
          <Circle cx={57} cy={43} r={1.6} fill="#fff" />
          <Path d="M38 57q7 5 14 0" stroke={INK} strokeWidth={3} fill="none" strokeLinecap="round" />
        </G>
      );
  }
}

/**
 * Lumi, l'ampoule mascotte, dessinée en SVG (react-native-svg) d'après la maquette.
 *
 * Animations (Reanimated) :
 *   - au repos, elle flotte doucement (boucle infinie withRepeat) ;
 *   - `content` : un saut avec une petite rotation, et un halo jaune qui s'allume ;
 *   - `triste` : elle s'affaisse en penchant ;
 *   - `endormi` : respiration lente.
 * `reaction` permet de relancer l'animation même si l'humeur ne change pas
 * (deux bonnes réponses d'affilée = deux sauts).
 */
export function Lumi({
  mood = 'neutre',
  size = 84,
  reaction = 0,
}: {
  mood?: LumiMood;
  size?: number;
  reaction?: number;
}) {
  const y = useSharedValue(0);
  const rotate = useSharedValue(0);
  const scaleY = useSharedValue(1);
  const glow = useSharedValue(0);

  useEffect(() => {
    cancelAnimation(y);
    cancelAnimation(rotate);
    cancelAnimation(scaleY);
    const idle = (amplitude: number, duration: number) =>
      withRepeat(
        withSequence(
          withTiming(-amplitude, { duration, easing: Easing.inOut(Easing.sin) }),
          withTiming(0, { duration, easing: Easing.inOut(Easing.sin) }),
        ),
        -1,
      );

    if (mood === 'content') {
      y.value = withSequence(
        withTiming(-26, { duration: 180, easing: Easing.out(Easing.quad) }),
        withSpring(0, { damping: 8, stiffness: 220 }),
        withDelay(200, idle(5, 1300)),
      );
      rotate.value = withSequence(withTiming(-8, { duration: 180 }), withSpring(0, { damping: 6 }));
      scaleY.value = withSequence(withDelay(180, withTiming(0.9, { duration: 90 })), withSpring(1));
      glow.value = withSequence(withTiming(1, { duration: 250 }), withDelay(500, withTiming(0, { duration: 600 })));
    } else if (mood === 'triste') {
      y.value = withTiming(4, { duration: 500 });
      rotate.value = withTiming(6, { duration: 500 });
      scaleY.value = withTiming(1);
      glow.value = withTiming(0);
    } else if (mood === 'endormi') {
      rotate.value = withTiming(-4, { duration: 600 });
      y.value = withTiming(2, { duration: 600 });
      scaleY.value = withRepeat(
        withSequence(withTiming(0.96, { duration: 1800 }), withTiming(1, { duration: 1800 })),
        -1,
      );
      glow.value = withTiming(0);
    } else {
      rotate.value = withTiming(0);
      scaleY.value = withTiming(1);
      glow.value = withTiming(0);
      y.value = idle(5, 1300);
    }
  }, [mood, reaction, y, rotate, scaleY, glow]);

  const bodyStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: y.value },
      { rotate: `${rotate.value}deg` },
      { scaleY: scaleY.value },
    ],
  }));
  const glowStyle = useAnimatedStyle(() => ({
    opacity: glow.value * 0.4,
    transform: [{ scale: 0.8 + glow.value * 0.4 }],
  }));

  const height = (size * 104) / 90;
  return (
    <View style={{ width: size, height }} accessibilityLabel="Lumi, la mascotte ampoule">
      <Animated.View
        style={[
          styles.glow,
          { width: size, height: size, borderRadius: size / 2, boxShadow: `0px 0px ${size / 3}px ${size / 6}px ${colors.sun}` },
          glowStyle,
        ]}
      />
      <Animated.View style={[{ width: size, height, transformOrigin: 'bottom' }, bodyStyle]}>
        <Svg width={size} height={height} viewBox="0 0 90 104">
          <Path
            d="M45 6c20 0 34 14 34 33c0 13-7 21-13 28c-3 4-4 7-4 11H28c0-4-1-7-4-11c-6-7-13-15-13-28C11 20 25 6 45 6z"
            fill={mood === 'endormi' ? '#e0b445' : colors.sun}
            stroke={INK}
            strokeWidth={3}
          />
          <Path d="M24 26q6-11 18-12" stroke="#fff" strokeWidth={4} fill="none" strokeLinecap="round" opacity={0.7} />
          <Face mood={mood} />
          <Circle cx={24} cy={54} r={4} fill={colors.coral} opacity={0.35} />
          <Circle cx={66} cy={54} r={4} fill={colors.coral} opacity={0.35} />
          <Rect x={28} y={78} width={34} height={9} rx={3} fill={colors.deep} stroke={INK} strokeWidth={3} />
          <Rect x={32} y={87} width={26} height={9} rx={3} fill={colors.deep} stroke={INK} strokeWidth={3} />
        </Svg>
      </Animated.View>
      {mood === 'endormi' && (
        <Animated.View entering={FadeIn.delay(300)} style={styles.zzz}>
          <AppText style={styles.zzzText}>z z</AppText>
        </Animated.View>
      )}
    </View>
  );
}

/** Lumi + sa bulle de dialogue. La bulle réapparaît en glissant quand le texte change. */
export function LumiSays({
  text,
  mood,
  reaction,
  size = 72,
}: {
  text: string;
  mood?: LumiMood;
  reaction?: number;
  size?: number;
}) {
  return (
    <View style={styles.says}>
      <Lumi mood={mood} size={size} reaction={reaction} />
      <Animated.View key={text} entering={FadeIn.duration(250)} style={styles.bubble}>
        <AppText style={styles.bubbleText}>{text}</AppText>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  glow: { position: 'absolute', top: 0, left: 0, backgroundColor: colors.sun },
  zzz: { position: 'absolute', top: -6, right: -10 },
  zzzText: { fontFamily: fonts.title, fontSize: 18, color: colors.inkSoft },
  says: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  bubble: {
    flexShrink: 1,
    backgroundColor: colors.card,
    borderWidth: 2,
    borderColor: colors.line,
    borderRadius: radius.lg,
    borderBottomLeftRadius: 4,
    paddingVertical: 8,
    paddingHorizontal: 12,
    marginBottom: 40,
  },
  bubbleText: { fontFamily: fonts.bodySemi, fontSize: 15, lineHeight: 21 },
});
