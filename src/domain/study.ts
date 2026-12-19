import type {
  CardOutcome,
  Deck,
  Flashcard,
  ScheduleUnit,
  StudyHistory,
  StudyMode,
  StudySession,
  StudyUndoEntry,
} from '../types/models.js';
import { createId } from './id.js';
import { applyReviewToCard, computeReviewTransition, getDueCards } from './leitner.js';

export const EMPTY_STUDY_HISTORY: StudyHistory = {
  undoStack: [],
  redoStack: [],
};

export const TIMED_MODE_DURATION_SECONDS = 15;
export const TIMED_MODE_WARNING_SECONDS = 5;

export function getCurrentSessionCardId(session: StudySession): string | null {
  if (session.status !== 'active') {
    return null;
  }
  return session.cardIds[session.currentIndex] ?? null;
}

export function createStudySession(
  deck: Deck,
  deckCards: readonly Flashcard[],
  mode: StudyMode,
  now: number
): StudySession | null {
  const dueCards = getDueCards(deckCards, now);
  if (dueCards.length === 0) {
    return null;
  }
  return {
    id: createId('session'),
    deckId: deck.id,
    deckName: deck.name,
    mode,
    cardIds: dueCards.map((card) => card.id),
    currentIndex: 0,
    correctCount: 0,
    wrongCount: 0,
    boxChangedCount: 0,
    timedOutCount: 0,
    outcomes: [],
    startedAt: now,
    status: 'active',
    finishedAt: null,
  };
}

export interface AnswerSessionResult {
  readonly session: StudySession;
  readonly updatedCard: Flashcard;
  readonly outcome: CardOutcome;
  readonly undoEntry: StudyUndoEntry;
}

export function recordSessionAnswer(
  session: StudySession,
  card: Flashcard,
  isCorrect: boolean,
  isTimeout: boolean,
  unit: ScheduleUnit,
  now: number
): AnswerSessionResult | null {
  const currentCardId = getCurrentSessionCardId(session);
  if (!currentCardId || currentCardId !== card.id) {
    return null;
  }

  const effectiveCorrect = isTimeout ? false : isCorrect;
  const transition = computeReviewTransition(card.box, effectiveCorrect, unit, now);
  const updatedCard = applyReviewToCard(card, transition.newBox, transition.nextReviewAt, now);

  const outcome: CardOutcome = {
    cardId: card.id,
    isCorrect: effectiveCorrect,
    isTimeout,
    previousBox: transition.previousBox,
    newBox: transition.newBox,
    previousNextReviewAt: card.nextReviewAt,
    newNextReviewAt: transition.nextReviewAt,
    answeredAt: now,
  };

  const nextIndex = session.currentIndex + 1;
  const isFinished = nextIndex >= session.cardIds.length;

  const updatedSession: StudySession = {
    ...session,
    currentIndex: nextIndex,
    correctCount: session.correctCount + (effectiveCorrect ? 1 : 0),
    wrongCount: session.wrongCount + (effectiveCorrect ? 0 : 1),
    boxChangedCount: session.boxChangedCount + (transition.boxChanged ? 1 : 0),
    timedOutCount: session.timedOutCount + (isTimeout ? 1 : 0),
    outcomes: [...session.outcomes, outcome],
    status: isFinished ? 'finished' : 'active',
    finishedAt: isFinished ? now : null,
  };

  return {
    session: updatedSession,
    updatedCard,
    outcome,
    undoEntry: {
      previousSession: session,
      previousCard: card,
      nextSession: updatedSession,
      nextCard: updatedCard,
    },
  };
}

export function finishSessionEarly(session: StudySession, now: number): StudySession {
  if (session.status === 'finished') {
    return session;
  }
  return {
    ...session,
    status: 'finished',
    finishedAt: now,
  };
}

export function removeCardsFromActiveSession(
  session: StudySession | null,
  removedCardIds: ReadonlySet<string>,
  now: number
): StudySession | null {
  if (!session || session.status !== 'active' || removedCardIds.size === 0) {
    return session;
  }

  let removedBeforeCurrent = 0;
  const remainingIds: string[] = [];

  for (let i = 0; i < session.cardIds.length; i += 1) {
    const cardId = session.cardIds[i];
    if (!cardId) {
      continue;
    }
    if (removedCardIds.has(cardId)) {
      if (i < session.currentIndex) {
        removedBeforeCurrent += 1;
      }
      continue;
    }
    remainingIds.push(cardId);
  }

  if (remainingIds.length === session.cardIds.length) {
    return session;
  }

  if (remainingIds.length === 0) {
    return null;
  }

  const adjustedIndex = Math.max(0, session.currentIndex - removedBeforeCurrent);
  const isFinished = adjustedIndex >= remainingIds.length;

  return {
    ...session,
    cardIds: remainingIds,
    currentIndex: adjustedIndex,
    status: isFinished ? 'finished' : 'active',
    finishedAt: isFinished ? now : null,
  };
}

export function pushUndoEntry(history: StudyHistory, entry: StudyUndoEntry): StudyHistory {
  return {
    undoStack: [...history.undoStack, entry],
    redoStack: [],
  };
}

export interface HistoryStepResult {
  readonly session: StudySession;
  readonly card: Flashcard;
  readonly history: StudyHistory;
}

export function undoLastAnswer(history: StudyHistory): HistoryStepResult | null {
  if (history.undoStack.length === 0) {
    return null;
  }
  const entry = history.undoStack[history.undoStack.length - 1];
  if (!entry) {
    return null;
  }
  return {
    session: entry.previousSession,
    card: entry.previousCard,
    history: {
      undoStack: history.undoStack.slice(0, -1),
      redoStack: [...history.redoStack, entry],
    },
  };
}

export function redoLastAnswer(history: StudyHistory): HistoryStepResult | null {
  if (history.redoStack.length === 0) {
    return null;
  }
  const entry = history.redoStack[history.redoStack.length - 1];
  if (!entry) {
    return null;
  }
  return {
    session: entry.nextSession,
    card: entry.nextCard,
    history: {
      undoStack: [...history.undoStack, entry],
      redoStack: history.redoStack.slice(0, -1),
    },
  };
}

export interface StudySummaryStats {
  readonly totalAnswered: number;
  readonly totalPlanned: number;
  readonly correctCount: number;
  readonly wrongCount: number;
  readonly successRatePercent: number;
  readonly durationMs: number;
  readonly boxChangedCount: number;
  readonly timedOutCount: number;
}

export function computeStudySummary(session: StudySession, now: number): StudySummaryStats {
  const totalAnswered = session.correctCount + session.wrongCount;
  const successRatePercent =
    totalAnswered === 0 ? 0 : Math.round((session.correctCount / totalAnswered) * 100);
  const endTime = session.finishedAt ?? now;
  const durationMs = Math.max(0, endTime - session.startedAt);
  return {
    totalAnswered,
    totalPlanned: session.cardIds.length,
    correctCount: session.correctCount,
    wrongCount: session.wrongCount,
    successRatePercent,
    durationMs,
    boxChangedCount: session.boxChangedCount,
    timedOutCount: session.timedOutCount,
  };
}
