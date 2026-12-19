import type { BoxNumber, Flashcard, ReviewFilter, ScheduleUnit } from '../types/models.js';

export const BOX_NUMBERS: readonly BoxNumber[] = [1, 2, 3, 4, 5];

export const BOX_INTERVAL_UNITS: Readonly<Record<BoxNumber, number>> = {
  1: 1,
  2: 2,
  3: 4,
  4: 8,
  5: 16,
};

const NEXT_BOX_ON_CORRECT: Readonly<Record<BoxNumber, BoxNumber>> = {
  1: 2,
  2: 3,
  3: 4,
  4: 5,
  5: 5,
};

const MS_PER_MINUTE = 60 * 1000;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

export interface ReviewTransition {
  readonly previousBox: BoxNumber;
  readonly newBox: BoxNumber;
  readonly intervalCount: number;
  readonly unit: ScheduleUnit;
  readonly nextReviewAt: number;
  readonly boxChanged: boolean;
}

export function isBoxNumber(value: unknown): value is BoxNumber {
  return value === 1 || value === 2 || value === 3 || value === 4 || value === 5;
}

export function getIntervalMs(box: BoxNumber, unit: ScheduleUnit): number {
  const intervalCount = BOX_INTERVAL_UNITS[box];
  return intervalCount * (unit === 'minutes' ? MS_PER_MINUTE : MS_PER_DAY);
}

export function getNextBox(currentBox: BoxNumber, isCorrect: boolean): BoxNumber {
  if (!isCorrect) {
    return 1;
  }
  return NEXT_BOX_ON_CORRECT[currentBox];
}

export function computeReviewTransition(
  currentBox: BoxNumber,
  isCorrect: boolean,
  unit: ScheduleUnit,
  now: number
): ReviewTransition {
  const newBox = getNextBox(currentBox, isCorrect);
  const intervalCount = BOX_INTERVAL_UNITS[newBox];
  const nextReviewAt = now + getIntervalMs(newBox, unit);
  return {
    previousBox: currentBox,
    newBox,
    intervalCount,
    unit,
    nextReviewAt,
    boxChanged: newBox !== currentBox,
  };
}

export function isCardDue(card: Pick<Flashcard, 'nextReviewAt'>, now: number): boolean {
  return card.nextReviewAt <= now;
}

export function getDueCards(cards: readonly Flashcard[], now: number): Flashcard[] {
  return cards
    .filter((card) => isCardDue(card, now))
    .sort((a, b) => {
      if (a.nextReviewAt !== b.nextReviewAt) {
        return a.nextReviewAt - b.nextReviewAt;
      }
      return a.createdAt - b.createdAt;
    });
}

export function getNearestNextReviewAt(cards: readonly Flashcard[], now: number): number | null {
  let nearest: number | null = null;
  for (const card of cards) {
    if (card.nextReviewAt > now) {
      if (nearest === null || card.nextReviewAt < nearest) {
        nearest = card.nextReviewAt;
      }
    }
  }
  return nearest;
}

export function filterCards(
  cards: readonly Flashcard[],
  searchQuery: string,
  reviewFilter: ReviewFilter,
  now: number,
  deckIdFilter: string = 'all'
): Flashcard[] {
  const normalizedQuery = searchQuery.trim().toLowerCase();
  return cards.filter((card) => {
    if (deckIdFilter !== 'all' && card.deckId !== deckIdFilter) {
      return false;
    }
    if (reviewFilter === 'due' && !isCardDue(card, now)) {
      return false;
    }
    if (reviewFilter === 'not-due' && isCardDue(card, now)) {
      return false;
    }
    if (normalizedQuery.length === 0) {
      return true;
    }
    const questionMatch = card.question.toLowerCase().includes(normalizedQuery);
    const answerMatch = card.answer.toLowerCase().includes(normalizedQuery);
    return questionMatch || answerMatch;
  });
}

export function applyReviewToCard(
  card: Flashcard,
  newBox: BoxNumber,
  newNextReviewAt: number,
  updatedAt: number
): Flashcard {
  return {
    ...card,
    box: newBox,
    nextReviewAt: newNextReviewAt,
    updatedAt,
  };
}
