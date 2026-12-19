import assert from 'node:assert/strict';
import test from 'node:test';
import {
  advanceWrittenExam,
  createWrittenExamSession,
  evaluateExamAnswer,
} from '../src/domain/exam.js';
import {
  computeStudySummary,
  createStudySession,
  EMPTY_STUDY_HISTORY,
  finishSessionEarly,
  pushUndoEntry,
  recordSessionAnswer,
  redoLastAnswer,
  removeCardsFromActiveSession,
  undoLastAnswer,
} from '../src/domain/study.js';
import type { Deck, NormalCard } from '../src/types/models.js';

const NOW = 1_700_000_000_000;
const deck: Deck = { id: 'd1', name: 'Test Deck', createdAt: NOW, updatedAt: NOW };
const cards: NormalCard[] = [
  { kind: 'normal', id: 'c1', deckId: 'd1', question: 'Q1', answer: 'A1', box: 1, nextReviewAt: NOW - 100, createdAt: 1, updatedAt: 1 },
  { kind: 'normal', id: 'c2', deckId: 'd1', question: 'Q2', answer: 'A2', box: 5, nextReviewAt: NOW - 50, createdAt: 2, updatedAt: 2 },
  { kind: 'normal', id: 'c3', deckId: 'd1', question: 'Q3', answer: 'A3', box: 2, nextReviewAt: NOW - 10, createdAt: 3, updatedAt: 3 },
];

test('study session tracks boxChangedCount, Undo/Redo, and clearing Redo on new answer', () => {
  const session = createStudySession(deck, cards, 'normal', NOW);
  assert.ok(session);
  assert.deepEqual(session.cardIds, ['c1', 'c2', 'c3']);

  // Answer c1 wrong (1 -> 1: boxChanged = false)
  const step1 = recordSessionAnswer(session, cards[0]!, false, false, 'days', NOW + 10);
  assert.ok(step1);
  assert.equal(step1.updatedCard.box, 1);
  assert.equal(step1.session.boxChangedCount, 0);
  let history = pushUndoEntry(EMPTY_STUDY_HISTORY, step1.undoEntry);

  // Answer c2 right (5 -> 5: boxChanged = false)
  const step2 = recordSessionAnswer(step1.session, cards[1]!, true, false, 'days', NOW + 20);
  assert.ok(step2);
  assert.equal(step2.updatedCard.box, 5);
  assert.equal(step2.session.boxChangedCount, 0);
  history = pushUndoEntry(history, step2.undoEntry);

  // Undo step2
  const undone = undoLastAnswer(history);
  assert.ok(undone);
  assert.equal(undone.session.currentIndex, 1);
  assert.equal(undone.session.correctCount, 0);
  assert.equal(undone.card.id, 'c2');
  history = undone.history;

  // Redo step2
  const redone = redoLastAnswer(history);
  assert.ok(redone);
  assert.equal(redone.session.currentIndex, 2);
  assert.equal(redone.session.correctCount, 1);

  // Undo again and answer differently -> redo stack cleared
  const undone2 = undoLastAnswer(redone.history);
  assert.ok(undone2);
  const altStep2 = recordSessionAnswer(undone2.session, cards[1]!, false, false, 'days', NOW + 30);
  assert.ok(altStep2);
  assert.equal(altStep2.updatedCard.box, 1);
  assert.equal(altStep2.session.boxChangedCount, 1);
  const afterNewAnswerHistory = pushUndoEntry(undone2.history, altStep2.undoEntry);
  assert.equal(afterNewAnswerHistory.redoStack.length, 0);

  // Early finish keeps unanswered card untouched
  const finished = finishSessionEarly(altStep2.session, NOW + 5000);
  const summary = computeStudySummary(finished, NOW + 5000);
  assert.equal(summary.totalAnswered, 2);
  assert.equal(summary.wrongCount, 2);
  assert.equal(summary.boxChangedCount, 1);
  assert.equal(summary.durationMs, 5000);
});

test('removing deleted card from active session shifts index cleanly', () => {
  const session = createStudySession(deck, cards, 'normal', NOW);
  assert.ok(session);
  const step1 = recordSessionAnswer(session, cards[0]!, true, false, 'days', NOW + 10);
  assert.ok(step1);

  const afterRemovePrev = removeCardsFromActiveSession(step1.session, new Set(['c1']), NOW + 20);
  assert.ok(afterRemovePrev);
  assert.deepEqual(afterRemovePrev.cardIds, ['c2', 'c3']);
  assert.equal(afterRemovePrev.currentIndex, 0);
  assert.equal(afterRemovePrev.status, 'active');

  const afterRemoveAll = removeCardsFromActiveSession(afterRemovePrev, new Set(['c2', 'c3']), NOW + 30);
  assert.equal(afterRemoveAll, null);
});

test('written exam evaluates trimmed answers and does not mutate cards', () => {
  const exam = createWrittenExamSession(deck, cards);
  assert.ok(exam);

  const eval1 = evaluateExamAnswer(cards[0]!, '  A1  ');
  assert.equal(eval1.isCorrect, true);
  const after1 = advanceWrittenExam(exam, cards[0]!, eval1);

  const eval2 = evaluateExamAnswer(cards[1]!, 'wrong');
  assert.equal(eval2.isCorrect, false);
  const after2 = advanceWrittenExam(after1, cards[1]!, eval2);

  assert.equal(after2.correctCount, 1);
  assert.equal(after2.wrongCount, 1);
  assert.equal(after2.mistakes.length, 1);
  assert.equal(after2.mistakes[0]?.userAnswer, 'wrong');
  assert.equal(after2.mistakes[0]?.correctAnswer, 'A2');
  assert.equal(cards[1]?.box, 5);
});
