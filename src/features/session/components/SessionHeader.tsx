import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, withSpring } from 'react-native-reanimated';

import { AppText } from '@/components/AppText';
import { colors, fonts, radius } from '@/theme';

/**
 * Barre du haut : la croix pour quitter (tout est déjà sauvegardé, donc pas
 * de confirmation, #13) et la barre de progression qui se remplit avec un
 * petit rebond (withSpring).
 */
export function SessionHeader({
  onClose,
  done,
  total,
}: {
  onClose: () => void;
  done: number;
  total: number;
}) {
  const ratio = total > 0 ? done / total : 0;
  // Largeur de la barre en pixels, mesurée au premier affichage (onLayout).
  const [trackWidth, setTrackWidth] = useState(0);
  const fill = useAnimatedStyle(() => ({
    width: withSpring(ratio * trackWidth, { damping: 14, stiffness: 120 }),
  }));

  return (
    <View style={styles.bar}>
      <Pressable
        onPress={onClose}
        hitSlop={14}
        accessibilityRole="button"
        accessibilityLabel="Quitter la session"
      >
        <AppText style={styles.close}>✕</AppText>
      </Pressable>
      <View style={styles.track} onLayout={(e) => setTrackWidth(e.nativeEvent.layout.width)}>
        <Animated.View style={[styles.fill, fill]} />
      </View>
      <AppText style={styles.count}>
        {done}/{total}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  close: { fontFamily: fonts.bodyBold, fontSize: 20, color: colors.inkSoft, paddingHorizontal: 4 },
  track: { flex: 1, height: 12, borderRadius: radius.pill, backgroundColor: colors.soft, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: radius.pill, backgroundColor: colors.mint },
  count: { fontFamily: fonts.bodyBold, fontSize: 14, color: colors.inkSoft, minWidth: 36, textAlign: 'right' },
});

/** Pastille jaune (thème, « Nouveau », « Révision »...). */
export function Tag({ label, tone = 'sun' }: { label: string; tone?: 'sun' | 'soft' }) {
  return (
    <View style={[tagStyles.tag, tone === 'soft' && tagStyles.soft]}>
      <AppText style={[tagStyles.text, tone === 'soft' && tagStyles.softText]}>{label}</AppText>
    </View>
  );
}

const tagStyles = StyleSheet.create({
  tag: {
    alignSelf: 'flex-start',
    backgroundColor: colors.sun,
    borderRadius: radius.pill,
    paddingHorizontal: 12,
    paddingVertical: 2,
  },
  soft: { backgroundColor: colors.soft },
  text: { fontFamily: fonts.bodyBold, fontSize: 13, lineHeight: 20, color: colors.inkDark },
  softText: { color: colors.inkSoft },
});
