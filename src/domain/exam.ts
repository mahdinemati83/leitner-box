import type { Deck, Flashcard, WrittenExamSession } from '../types/models.js';
import { checkWrittenAnswer } from './validation.js';

export function createWrittenExamSession(
  deck: Deck,
  deckCards: readonly Flashcard[]
): WrittenExamSession | null {
  if (deckCards.length === 0) {
    return null;
  }
  return {
    deckId: deck.id,
    deckName: deck.name,
    cardIds: deckCards.map((card) => card.id),
    currentIndex: 0,
    correctCount: 0,
    wrongCount: 0,
    mistakes: [],
    status: 'active',
  };
}

export function getCurrentExamCardId(session: WrittenExamSession): string | null {
  if (session.status !== 'active') {
    return null;
  }
  return session.cardIds[session.currentIndex] ?? null;
}

export interface ExamAnswerEvaluation {
  readonly isCorrect: boolean;
  readonly expectedAnswer: string;
  readonly userAnswer: string;
}

export function evaluateExamAnswer(card: Flashcard, rawUserAnswer: string): ExamAnswerEvaluation {
  return {
    isCorrect: checkWrittenAnswer(rawUserAnswer, card.answer),
    expectedAnswer: card.answer,
    userAnswer: rawUserAnswer.trim(),
  };
}

export function advanceWrittenExam(
  session: WrittenExamSession,
  card: Flashcard,
  evaluation: ExamAnswerEvaluation
): WrittenExamSession {
  const nextIndex = session.currentIndex + 1;
  const isFinished = nextIndex >= session.cardIds.length;
  const nextMistakes = evaluation.isCorrect
    ? session.mistakes
    : [
        ...session.mistakes,
        {
          cardId: card.id,
          question: card.question,
          userAnswer: evaluation.userAnswer,
          correctAnswer: evaluation.expectedAnswer,
        },
      ];

  return {
    ...session,
    currentIndex: nextIndex,
    correctCount: session.correctCount + (evaluation.isCorrect ? 1 : 0),
    wrongCount: session.wrongCount + (evaluation.isCorrect ? 0 : 1),
    mistakes: nextMistakes,
    status: isFinished ? 'finished' : 'active',
  };
}
