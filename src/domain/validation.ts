import type { Deck, Result } from '../types/models.js';

export function normalizeDeckName(name: string): string {
  return name.trim().replace(/\s+/g, ' ').toLowerCase();
}

export function validateDeckName(
  rawName: string,
  existingDecks: readonly Deck[],
  excludeDeckId?: string
): Result<string> {
  const trimmed = rawName.trim().replace(/\s+/g, ' ');
  if (trimmed.length === 0) {
    return { ok: false, error: 'نام مجموعه نمی‌تواند خالی باشد.' };
  }
  const normalized = normalizeDeckName(trimmed);
  const duplicate = existingDecks.some(
    (deck) => deck.id !== excludeDeckId && normalizeDeckName(deck.name) === normalized
  );
  if (duplicate) {
    return { ok: false, error: 'مجموعه‌ای با این نام از قبل وجود دارد.' };
  }
  return { ok: true, value: trimmed };
}

export function validateNormalCardFields(
  rawQuestion: string,
  rawAnswer: string
): Result<{ readonly question: string; readonly answer: string }> {
  const question = rawQuestion.trim();
  const answer = rawAnswer.trim();
  if (question.length === 0) {
    return { ok: false, error: 'متن سوال نمی‌تواند خالی باشد.' };
  }
  if (answer.length === 0) {
    return { ok: false, error: 'متن پاسخ نمی‌تواند خالی باشد.' };
  }
  return { ok: true, value: { question, answer } };
}

export function checkWrittenAnswer(userInput: string, expectedAnswer: string): boolean {
  return userInput.trim() === expectedAnswer.trim();
}
