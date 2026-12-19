import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildClozeCardsForNewNote,
  parseClozeText,
  syncClozeNoteEdit,
} from '../src/domain/cloze.js';
import type { ClozeCard, ClozeNote } from '../src/types/models.js';

const NOW = 1_700_000_000_000;

test('parseClozeText handles multiple and duplicate blanks with occurrence keys', () => {
  const result = parseClozeText('[[آب]] و [[نان]] و [[آب]]');
  assert.equal(result.ok, true);
  if (!result.ok) return;

  assert.equal(result.value.length, 3);
  assert.equal(result.value[0]?.blankKey, 'آب#1');
  assert.equal(result.value[0]?.question, '_____ و نان و آب');
  assert.equal(result.value[1]?.blankKey, 'نان#1');
  assert.equal(result.value[1]?.question, 'آب و _____ و آب');
  assert.equal(result.value[2]?.blankKey, 'آب#2');
  assert.equal(result.value[2]?.question, 'آب و نان و _____');
  assert.equal(result.value[0]?.revealedText, 'آب و نان و آب');
});

test('parseClozeText rejects invalid cloze inputs', () => {
  const invalidSamples = [
    '',
    'بدون جای خالی',
    'پایتخت ایران [[تهران است',
    'پایتخت ایران تهران]] است',
    '[[   ]] متن خالی',
    '[[الف [[ب]] ]] تودرتو',
  ];

  for (const sample of invalidSamples) {
    assert.equal(parseClozeText(sample).ok, false, `Expected invalid: ${sample}`);
  }
});

test('syncClozeNoteEdit preserves box and nextReviewAt for unchanged blanks', () => {
  const note: ClozeNote = {
    id: 'note_1',
    deckId: 'deck_1',
    sourceText: '[[آب]] و [[نان]] و [[آب]]',
    createdAt: NOW,
    updatedAt: NOW,
  };
  const initialParsed = parseClozeText(note.sourceText);
  assert.equal(initialParsed.ok, true);
  if (!initialParsed.ok) return;

  const initialCards: ClozeCard[] = buildClozeCardsForNewNote(
    note,
    initialParsed.value,
    new Set(),
    NOW
  ).map((card): ClozeCard => {
    if (card.blankKey === 'آب#1') {
      return { ...card, box: 3, nextReviewAt: NOW + 99999 };
    }
    if (card.blankKey === 'نان#1') {
      return { ...card, box: 4, nextReviewAt: NOW + 77777 };
    }
    return card;
  });

  // Edit: keep آب#1 and نان#1, remove آب#2, add چای#1
  const synced = syncClozeNoteEdit(note, '[[آب]]، [[چای]] و [[نان]]', initialCards, NOW + 1000);
  assert.equal(synced.ok, true);
  if (!synced.ok) return;

  assert.equal(synced.value.keptCount, 2);
  assert.equal(synced.value.addedCount, 1);
  assert.equal(synced.value.removedCardIds.length, 1);

  const waterCard = synced.value.updatedCards.find((card) => card.blankKey === 'آب#1');
  const breadCard = synced.value.updatedCards.find((card) => card.blankKey === 'نان#1');
  const teaCard = synced.value.updatedCards.find((card) => card.blankKey === 'چای#1');

  assert.equal(waterCard?.box, 3);
  assert.equal(waterCard?.nextReviewAt, NOW + 99999);
  assert.equal(breadCard?.box, 4);
  assert.equal(breadCard?.nextReviewAt, NOW + 77777);
  assert.equal(teaCard?.box, 1);
  assert.equal(teaCard?.nextReviewAt, NOW + 1000);
});
