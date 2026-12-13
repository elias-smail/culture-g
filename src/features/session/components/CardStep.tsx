import * as Haptics from 'expo-haptics';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated, { SlideInRight } from 'react-native-reanimated';

import { Button } from '@/components/Button';
import { LumiSays, type LumiMood } from '@/components/Lumi';
import type { Quality } from '@/features/srs/sm2';
import { themeLabels } from '@/theme';
import { themeOfCard } from '@/types/content';

import { isPassing, modeFor, qcmQuality } from '../queue';
import type { AnswerMode, QueueItem } from '../types';
import { FlipCard } from './FlipCard';
import { QcmCard } from './QcmCard';
import { SessionHeader, Tag } from './SessionHeader';

const SAY = {
  qcm: ['À toi de jouer !', 'Tu la connais, celle-là ?', 'Prends ton temps.'],
  flip: ['Cherche dans ta tête, puis retourne.', 'Tu t’en souviens ?', 'Allez, de mémoire !'],
  retry: ['On la retente ?', 'Deuxième chance !'],
  happy: ['Bien joué !', 'Exactement !', 'Tu gères.', 'Bravo !'],
  sad: ['Pas grave, on la revoit vite.', 'Presque ! Elle reviendra.', 'On apprend en se trompant.'],
};

/** Choix « au hasard » mais stable pour une carte donnée (pas de changement à chaque rendu). */
function pick(lines: string[], seed: string): string {
  let h = 0;
  for (const c of seed) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return lines[h % lines.length];
}

/**
 * Une carte de la session : en-tête, pastilles, la carte (QCM ou à
 * retourner selon modeFor), Lumi qui réagit, puis « Continuer ».
 * Le composant est recréé à chaque carte (key côté écran) : son état local
 * repart donc de zéro, et l'animation d'entrée SlideInRight se rejoue.
 */
export function CardStep({
  item,
  done,
  total,
  onClose,
  onAnswer,
  onNext,
}: {
  item: QueueItem;
  done: number;
  total: number;
  onClose: () => void;
  onAnswer: (quality: Quality, mode: AnswerMode) => Promise<void>;
  onNext: () => void;
}) {
  const mode = modeFor(item);
  const [picked, setPicked] = useState<string | null>(null);
  const [result, setResult] = useState<Quality | null>(null);

  const submit = (quality: Quality) => {
    setResult(quality);
    Haptics.notificationAsync(
      isPassing(quality) ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Error,
    ).catch(() => {});
    onAnswer(quality, mode);
  };

  const seed = `${item.card.id}-${done}`;
  let mood: LumiMood = 'neutre';
  let line = pick(item.isRetry ? SAY.retry : SAY[mode], seed);
  if (result !== null) {
    mood = isPassing(result) ? 'content' : 'triste';
    line = pick(isPassing(result) ? SAY.happy : SAY.sad, seed);
  }

  const kind = item.isRetry ? 'On la revoit' : item.isNew ? 'Nouveau' : 'Révision';

  return (
    <View style={styles.root}>
      <SessionHeader onClose={onClose} done={done} total={total} />
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <Animated.View entering={SlideInRight.springify().damping(16)} style={styles.card}>
          <View style={styles.tags}>
            <Tag label={themeLabels[themeOfCard(item.card.id)]} />
            <Tag label={kind} tone="soft" />
          </View>
          {mode === 'qcm' ? (
            <QcmCard
              card={item.card}
              picked={picked}
              onPick={(option, correct) => {
                setPicked(option);
                submit(qcmQuality(correct));
              }}
            />
          ) : (
            <FlipCard card={item.card} graded={result !== null} onGrade={submit} />
          )}
        </Animated.View>
      </ScrollView>
      <LumiSays text={line} mood={mood} reaction={result ?? 0} size={64} />
      {result !== null && <Button label="Continuer" onPress={onNext} />}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, gap: 14 },
  scroll: { flexGrow: 1, paddingBottom: 8 },
  card: { gap: 14 },
  tags: { flexDirection: 'row', gap: 8 },
});
