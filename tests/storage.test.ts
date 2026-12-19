import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildExportPayload,
  mergeImportedPayload,
  serializeExportPayload,
} from '../src/storage/jsonTransfer.js';
import {
  createEmptyState,
  parseExportPayloadJson,
  parseStoredStateJson,
} from '../src/storage/schema.js';
import type { PersistedState } from '../src/types/models.js';

const NOW = 1_700_000_000_000;

test('parseStoredStateJson recovers safely from corrupt JSON and invalid cards', () => {
  const corrupt = parseStoredStateJson('{broken json');
  assert.equal(corrupt.state.decks.length, 0);
  assert.ok(corrupt.warning);

  const partial = parseStoredStateJson(
    JSON.stringify({
      version: 1,
      decks: [{ id: 'd1', name: 'Math', createdAt: NOW, updatedAt: NOW }],
      clozeNotes: [],
      cards: [
        { kind: 'normal', id: 'ok', deckId: 'd1', question: '2+2', answer: '4', box: 1, nextReviewAt: NOW, createdAt: NOW, updatedAt: NOW },
        { kind: 'normal', id: 'no_box', deckId: 'd1', question: 'bad', answer: 'card', nextReviewAt: NOW, createdAt: NOW, updatedAt: NOW },
      ],
      activeSession: null,
      settings: { scheduleUnit: 'days' },
    })
  );
  assert.equal(partial.state.cards.length, 1);
  assert.equal(partial.state.cards[0]?.id, 'ok');
  assert.ok(partial.warning);
});

test('parseExportPayloadJson strictly rejects invalid files', () => {
  assert.equal(parseExportPayloadJson('not json').ok, false);
  assert.equal(
    parseExportPayloadJson(JSON.stringify({ version: 2, exportedAt: NOW, decks: [], clozeNotes: [], cards: [] })).ok,
    false
  );
  assert.equal(
    parseExportPayloadJson(
      JSON.stringify({
        version: 1,
        exportedAt: NOW,
        decks: [{ id: 'd1', name: 'A', createdAt: NOW, updatedAt: NOW }],
        clozeNotes: [],
        cards: [{ kind: 'normal', id: 'c1', deckId: 'missing', question: 'q', answer: 'a', box: 1, nextReviewAt: NOW, createdAt: NOW, updatedAt: NOW }],
      })
    ).ok,
    false
  );
});

test('mergeImportedPayload merges without ID/name conflicts and skips duplicate cards', () => {
  const current: PersistedState = {
    ...createEmptyState(),
    decks: [{ id: 'shared_id', name: 'English', createdAt: NOW, updatedAt: NOW }],
    cards: [
      { kind: 'normal', id: 'c_existing', deckId: 'shared_id', question: 'Hello', answer: 'سلام', box: 3, nextReviewAt: NOW + 5000, createdAt: NOW, updatedAt: NOW },
    ],
  };

  const incoming: PersistedState = {
    ...createEmptyState(),
    decks: [
      { id: 'other_id', name: ' english ', createdAt: NOW, updatedAt: NOW },
      { id: 'shared_id', name: 'Biology', createdAt: NOW, updatedAt: NOW },
    ],
    cards: [
      { kind: 'normal', id: 'c_dup', deckId: 'other_id', question: 'Hello', answer: 'سلام', box: 1, nextReviewAt: NOW, createdAt: NOW, updatedAt: NOW },
      { kind: 'normal', id: 'c_existing', deckId: 'other_id', question: 'Book', answer: 'کتاب', box: 2, nextReviewAt: NOW, createdAt: NOW, updatedAt: NOW },
      { kind: 'normal', id: 'c_bio', deckId: 'shared_id', question: 'Cell', answer: 'سلول', box: 1, nextReviewAt: NOW, createdAt: NOW, updatedAt: NOW },
    ],
  };

  const rawExport = serializeExportPayload(buildExportPayload(incoming, NOW));
  const parsed = parseExportPayloadJson(rawExport);
  assert.equal(parsed.ok, true);
  if (!parsed.ok) return;

  const merged = mergeImportedPayload(current, parsed.value);
  assert.equal(merged.summary.decksAdded, 1);
  assert.equal(merged.summary.decksMatched, 1);
  assert.equal(merged.summary.cardsAdded, 2);
  assert.equal(merged.summary.cardsSkipped, 1);
  assert.equal(merged.nextState.decks.length, 2);
  assert.equal(merged.nextState.cards.length, 3);

  // Existing progress preserved!
  const helloCard = merged.nextState.cards.find((card) => card.question === 'Hello');
  assert.equal(helloCard?.box, 3);

  // Re-importing same file adds nothing
  const mergedAgain = mergeImportedPayload(merged.nextState, parsed.value);
  assert.equal(mergedAgain.summary.cardsAdded, 0);
  assert.equal(mergedAgain.summary.decksAdded, 0);
  assert.equal(mergedAgain.nextState.cards.length, 3);
});
