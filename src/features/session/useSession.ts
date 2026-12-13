import { useCallback, useEffect, useRef, useState } from 'react';

import { useDb } from '@/db';
import type { Quality, SrsState } from '@/features/srs/sm2';
import { todayLocal } from '@/lib/date';

import { loadSessionPlan } from './plan';
import { advanceQueue } from './queue';
import { markDayDone, markStoryRead, recordAnswer } from './repository';
import type { AnswerMode, QueueItem, SessionPlan } from './types';

/**
 * Où en est la session. C'est une petite « machine à états » : l'écran
 * affiche l'étape en cours, et seules les actions ci-dessous la font avancer.
 */
export type SessionPhase =
  | { kind: 'loading' }
  | { kind: 'unavailable' }
  | { kind: 'error'; message: string }
  | { kind: 'story' }
  | { kind: 'cards' }
  /** Fini. `reason` dit pourquoi, pour adapter l'écran de fin. */
  | { kind: 'finished'; reason: 'done' | 'already' | 'empty' };

/**
 * Le cerveau de l'écran de session : il charge la file, enregistre chaque
 * réponse en base tout de suite (#4) et fait avancer la file.
 *
 * L'écran n'a jamais à toucher à SQL ni à SM-2 : il affiche `phase`,
 * `current`, et appelle finishStory / answer / next.
 */
export function useSession() {
  const db = useDb();
  // Le jour est figé au début de la session (#7) : une session commencée à
  // 23h50 et finie à 0h05 compte pour la veille.
  const [day] = useState(todayLocal);
  const [plan, setPlan] = useState<SessionPlan | null>(null);
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [answered, setAnswered] = useState(0);
  const [phase, setPhase] = useState<SessionPhase>({ kind: db ? 'loading' : 'unavailable' });
  // Résultat de la carte affichée, en attente du bouton « Continuer ».
  const pending = useRef<{ quality: Quality; after: SrsState } | null>(null);
  const busy = useRef(false);

  const fail = useCallback((error: unknown) => {
    setPhase({ kind: 'error', message: error instanceof Error ? error.message : String(error) });
  }, []);

  const finish = useCallback(async () => {
    if (!db) return;
    await markDayDone(db, day);
    setPhase({ kind: 'finished', reason: 'done' });
  }, [db, day]);

  useEffect(() => {
    if (!db) return;
    let cancelled = false;
    loadSessionPlan(db, day)
      .then(async (loaded) => {
        if (cancelled) return;
        setPlan(loaded);
        setQueue(loaded.queue);
        if (loaded.alreadyDone) setPhase({ kind: 'finished', reason: 'already' });
        else if (loaded.story && !loaded.storyAlreadyRead) setPhase({ kind: 'story' });
        else if (loaded.queue.length > 0) setPhase({ kind: 'cards' });
        // Récit lu aujourd'hui et plus rien à faire : l'appli a été fermée
        // juste avant la fin. On termine proprement.
        else if (loaded.storyAlreadyRead) await finish();
        // Ni récit ni révision : jour neutre (#7), on ne touche pas à la série.
        else setPhase({ kind: 'finished', reason: 'empty' });
      })
      .catch(fail);
    return () => {
      cancelled = true;
    };
  }, [db, day, fail, finish]);

  /** Fin du récit : il est noté comme lu, ses cartes entrent dans SM-2. */
  const finishStory = useCallback(async () => {
    if (!db || !plan?.story || busy.current) return;
    busy.current = true;
    try {
      await markStoryRead(db, plan.story, day);
      if (queue.length > 0) setPhase({ kind: 'cards' });
      else await finish();
    } catch (error) {
      fail(error);
    } finally {
      busy.current = false;
    }
  }, [db, plan, day, queue.length, fail, finish]);

  /** Réponse à la carte affichée : enregistrée tout de suite en base. */
  const answer = useCallback(
    async (quality: Quality, mode: AnswerMode) => {
      const item = queue[0];
      if (!db || !item || busy.current || pending.current) return;
      busy.current = true;
      try {
        const after = await recordAnswer(db, item, quality, mode, day);
        pending.current = { quality, after };
      } catch (error) {
        fail(error);
      } finally {
        busy.current = false;
      }
    },
    [db, queue, day, fail],
  );

  /** « Continuer » : carte suivante (la ratée repart en fin de file). */
  const next = useCallback(async () => {
    const result = pending.current;
    if (!result) return;
    pending.current = null;
    const rest = advanceQueue(queue, result.quality, result.after);
    setAnswered((n) => n + 1);
    setQueue(rest);
    if (rest.length === 0) await finish().catch(fail);
  }, [queue, finish, fail]);

  return {
    day,
    phase,
    story: plan?.story ?? null,
    current: queue[0] ?? null,
    answered,
    remaining: queue.length,
    finishStory,
    answer,
    next,
  };
}
