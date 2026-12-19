import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeReviewTransition,
  filterCards,
  getDueCards,
  getNearestNextReviewAt,
} from '../src/domain/leitner.js';
import { checkWrittenAnswer, validateDeckName, validateNormalCardFields } from '../src/domain/validation.js';
import type { BoxNumber, Deck, NormalCard } from '../src/types/models.js';

const NOW = 1_700_000_000_000;
const DAY_MS = 24 * 60 * 60 * 1000;
const MIN_MS = 60 * 1000;

test('Leitner transition table for all 5 boxes (days)', () => {
  const cases: ReadonlyArray<{
    readonly box: BoxNumber;
    readonly isCorrect: boolean;
    readonly expectedBox: BoxNumber;
    readonly expectedDays: number;
    readonly expectedChanged: boolean;
  }> = [
    { box: 1, isCorrect: true, expectedBox: 2, expectedDays: 2, expectedChanged: true },
    { box: 1, isCorrect: false, expectedBox: 1, expectedDays: 1, expectedChanged: false },
    { box: 2, isCorrect: true, expectedBox: 3, expectedDays: 4, expectedChanged: true },
    { box: 2, isCorrect: false, expectedBox: 1, expectedDays: 1, expectedChanged: true },
    { box: 3, isCorrect: true, expectedBox: 4, expectedDays: 8, expectedChanged: true },
    { box: 3, isCorrect: false, expectedBox: 1, expectedDays: 1, expectedChanged: true },
    { box: 4, isCorrect: true, expectedBox: 5, expectedDays: 16, expectedChanged: true },
    { box: 4, isCorrect: false, expectedBox: 1, expectedDays: 1, expectedChanged: true },
    { box: 5, isCorrect: true, expectedBox: 5, expectedDays: 16, expectedChanged: false },
    { box: 5, isCorrect: false, expectedBox: 1, expectedDays: 1, expectedChanged: true },
  ];

  for (const row of cases) {
    const result = computeReviewTransition(row.box, row.isCorrect, 'days', NOW);
    assert.equal(result.newBox, row.expectedBox);
    assert.equal(result.intervalCount, row.expectedDays);
    assert.equal(result.nextReviewAt, NOW + row.expectedDays * DAY_MS);
    assert.equal(result.boxChanged, row.expectedChanged);
  }
});

test('Leitner minute test mode uses exact minute intervals', () => {
  const result = computeReviewTransition(3, true, 'minutes', NOW);
  assert.equal(result.newBox, 4);
  assert.equal(result.nextReviewAt, NOW + 8 * MIN_MS);
});

test('Due cards sort oldest first and nearest future review is computed', () => {
  const cards: NormalCard[] = [
    { kind: 'normal', id: 'c1', deckId: 'd1', question: 'Q1', answer: 'A1', box: 1, nextReviewAt: NOW - 10, createdAt: 1, updatedAt: 1 },
    { kind: 'normal', id: 'c2', deckId: 'd1', question: 'Q2', answer: 'A2', box: 1, nextReviewAt: NOW - 500, createdAt: 2, updatedAt: 2 },
    { kind: 'normal', id: 'c3', deckId: 'd1', question: 'Q3', answer: 'A3', box: 2, nextReviewAt: NOW + 1000, createdAt: 3, updatedAt: 3 },
    { kind: 'normal', id: 'c4', deckId: 'd1', question: 'Q4', answer: 'A4', box: 2, nextReviewAt: NOW + 500, createdAt: 4, updatedAt: 4 },
  ];

  const due = getDueCards(cards, NOW);
  assert.deepEqual(due.map((c) => c.id), ['c2', 'c1']);
  assert.equal(getNearestNextReviewAt(cards, NOW), NOW + 500);
});

test('filterCards combines case-insensitive search and due status without mutating source', () => {
  const cards: NormalCard[] = [
    { kind: 'normal', id: 'c1', deckId: 'd1', question: 'Capital of France', answer: 'Paris', box: 1, nextReviewAt: NOW - 1, createdAt: 1, updatedAt: 1 },
    { kind: 'normal', id: 'c2', deckId: 'd1', question: 'Capital of Japan', answer: 'tokyo', box: 2, nextReviewAt: NOW + 5000, createdAt: 2, updatedAt: 2 },
  ];

  assert.deepEqual(filterCards(cards, 'PARIS', 'due', NOW).map((c) => c.id), ['c1']);
  assert.deepEqual(filterCards(cards, 'TOKYO', 'due', NOW).map((c) => c.id), []);
  assert.deepEqual(filterCards(cards, 'capital', 'not-due', NOW).map((c) => c.id), ['c2']);
  assert.equal(cards.length, 2);
});

test('deck and card validation rules', () => {
  const decks: Deck[] = [{ id: 'd1', name: 'English', createdAt: 1, updatedAt: 1 }];
  assert.equal(validateDeckName('   ', decks).ok, false);
  assert.equal(validateDeckName('  english  ', decks).ok, false);
  assert.equal(validateDeckName('English', decks, 'd1').ok, true);
  assert.equal(validateDeckName('Physics', decks).ok, true);

  assert.equal(validateNormalCardFields('  ', 'ans').ok, false);
  assert.equal(validateNormalCardFields('q', '  ').ok, false);
  assert.equal(validateNormalCardFields('  Q  ', '  A  ').ok, true);

  assert.equal(checkWrittenAnswer('  Hello  ', 'Hello'), true);
  assert.equal(checkWrittenAnswer('hello', 'Hello'), false);
});
