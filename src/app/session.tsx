import { router } from 'expo-router';
import { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { Button } from '@/components/Button';
import { LumiSays } from '@/components/Lumi';
import { Screen } from '@/components/Screen';
import { getSQLiteStatus } from '@/db';
import { CardStep } from '@/features/session/components/CardStep';
import { StoryReader } from '@/features/session/components/StoryReader';
import { useSession } from '@/features/session/useSession';
import { colors } from '@/theme';

/**
 * Session plein écran (#13) : le récit passage par passage, puis les cartes.
 * Toute la logique est dans useSession ; cet écran ne fait qu'afficher l'étape.
 *
 * Quitter (croix ou bouton retour Android) ne demande pas de confirmation :
 * chaque réponse est déjà enregistrée, on reprendra au même endroit.
 */
export default function SessionScreen() {
  const s = useSession();
  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

  // Session finie : on remplace l'écran par celui de fin (pas de retour possible
  // vers une session terminée).
  useEffect(() => {
    if (s.phase.kind === 'finished') {
      router.replace({ pathname: '/fin', params: { jour: s.day, etat: s.phase.reason } });
    }
  }, [s.phase, s.day]);

  let content;
  switch (s.phase.kind) {
    case 'story':
      content = s.story && <StoryReader story={s.story} onClose={close} onDone={s.finishStory} />;
      break;
    case 'cards':
      content = s.current && (
        <CardStep
          // Une clé différente à chaque carte = composant neuf, état remis à zéro.
          key={`${s.current.card.id}-${s.answered}`}
          item={s.current}
          done={s.answered}
          total={s.answered + s.remaining}
          onClose={close}
          onAnswer={s.answer}
          onNext={s.next}
        />
      );
      break;
    case 'unavailable':
      content = (
        <Message
          text={`SQLite n'est pas disponible, impossible d'enregistrer ta progression. Détail : ${unavailableReason()}`}
          onClose={close}
        />
      );
      break;
    case 'error':
      content = <Message text={`Oups, un souci : ${s.phase.message}`} onClose={close} />;
      break;
    default:
      content = (
        <View style={styles.center}>
          <ActivityIndicator color={colors.sun} size="large" />
        </View>
      );
  }

  return <Screen>{content}</Screen>;
}

function unavailableReason(): string {
  const status = getSQLiteStatus();
  return status.ok ? 'inconnu' : status.reason;
}

function Message({ text, onClose }: { text: string; onClose: () => void }) {
  return (
    <View style={styles.center}>
      <LumiSays text={text} mood="triste" />
      <Button label="Retour" tone="pine" onPress={onClose} style={styles.full} />
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', gap: 24 },
  full: { alignSelf: 'stretch' },
});
