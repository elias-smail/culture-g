import { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View, type ScrollViewInstance } from 'react-native';
import Animated, { FadeInDown, useAnimatedStyle, withTiming } from 'react-native-reanimated';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { LumiSays } from '@/components/Lumi';
import { colors, radius, themeLabels } from '@/theme';
import type { Story } from '@/types/content';

import { RichText } from './RichText';
import { SessionHeader, Tag } from './SessionHeader';

const LUMI_LINES = [
  'Installe-toi, je te raconte.',
  'Retiens bien ce qui est en jaune.',
  'Ça se corse...',
  'Tu suis toujours ?',
  'Encore un peu !',
];

/**
 * Le mini-récit, passage par passage (#13) : chaque « Suite » fait glisser
 * le passage suivant depuis le bas ; le passage en cours est mis en avant,
 * les précédents s'estompent. Après le dernier, la chute, puis « Aux cartes ».
 */
export function StoryReader({
  story,
  onClose,
  onDone,
}: {
  story: Story;
  onClose: () => void;
  onDone: () => void;
}) {
  // Nombre de passages affichés. Le cran « segments.length + 1 » = la chute.
  const [shown, setShown] = useState(1);
  const scroll = useRef<ScrollViewInstance>(null);
  const total = story.segments.length;
  const showOutro = shown > total;

  useEffect(() => {
    // Laisse le temps au nouveau passage d'apparaître avant de descendre.
    const t = setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 120);
    return () => clearTimeout(t);
  }, [shown]);

  const lumiLine = showOutro
    ? 'Voyons ce que tu as retenu !'
    : LUMI_LINES[Math.min(shown - 1, LUMI_LINES.length - 1)];

  return (
    <View style={styles.root}>
      <SessionHeader onClose={onClose} done={Math.min(shown, total)} total={total} />
      <ScrollView ref={scroll} contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <Tag label={`${themeLabels[story.theme]} · Récit du jour`} />
        <AppText variant="title">{story.title}</AppText>
        {story.segments.slice(0, Math.min(shown, total)).map((segment, i) => (
          <Segment key={segment.cardId} text={segment.text} active={!showOutro && i === shown - 1} />
        ))}
        {showOutro && (
          <Animated.View entering={FadeInDown.springify().damping(14)} style={styles.outro}>
            <AppText variant="bodyBold" style={styles.outroText}>
              {story.outro}
            </AppText>
          </Animated.View>
        )}
      </ScrollView>
      <LumiSays text={lumiLine} mood={showOutro ? 'content' : 'neutre'} size={64} />
      <Button
        label={showOutro ? 'Aux cartes' : 'Suite'}
        onPress={() => (showOutro ? onDone() : setShown((n) => n + 1))}
      />
    </View>
  );
}

function Segment({ text, active }: { text: string; active: boolean }) {
  const style = useAnimatedStyle(() => ({
    opacity: withTiming(active ? 1 : 0.5, { duration: 350 }),
    borderColor: withTiming(active ? colors.sun : 'transparent', { duration: 350 }),
  }));
  return (
    // Deux vues imbriquées : Reanimated refuse qu'une même vue ait à la fois
    // une animation d'entrée (entering) et une opacité animée.
    <Animated.View entering={FadeInDown.springify().damping(14)}>
      <Animated.View style={[styles.segment, style]}>
        <RichText text={text} style={styles.segmentText} />
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, gap: 14 },
  scroll: { gap: 14, paddingBottom: 12 },
  segment: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    padding: 18,
    borderWidth: 2,
  },
  segmentText: { fontSize: 18, lineHeight: 28 },
  outro: {
    backgroundColor: colors.pine,
    borderRadius: radius.lg,
    padding: 18,
  },
  outroText: { fontSize: 18, lineHeight: 27 },
});
