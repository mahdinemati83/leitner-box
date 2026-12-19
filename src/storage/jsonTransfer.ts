import { createUniqueId } from '../domain/id.js';
import { normalizeDeckName } from '../domain/validation.js';
import type {
  ClozeNote,
  Deck,
  ExportPayload,
  Flashcard,
  PersistedState,
} from '../types/models.js';

export function buildExportPayload(state: PersistedState, now: number): ExportPayload {
  return {
    version: 1,
    exportedAt: now,
    decks: state.decks,
    clozeNotes: state.clozeNotes,
    cards: state.cards,
  };
}

export function serializeExportPayload(payload: ExportPayload): string {
  return JSON.stringify(payload, null, 2);
}

export interface MergeSummary {
  readonly decksAdded: number;
  readonly decksMatched: number;
  readonly clozeNotesAdded: number;
  readonly clozeNotesMatched: number;
  readonly cardsAdded: number;
  readonly cardsSkipped: number;
}

export interface MergeResult {
  readonly nextState: PersistedState;
  readonly summary: MergeSummary;
}

function normalCardSignature(deckId: string, question: string, answer: string): string {
  return `${deckId}\u0000${question.trim()}\u0000${answer.trim()}`;
}

function clozeNoteSignature(deckId: string, sourceText: string): string {
  return `${deckId}\u0000${sourceText.trim()}`;
}

function clozeCardSignature(clozeNoteId: string, blankKey: string): string {
  return `${clozeNoteId}\u0000${blankKey}`;
}

export function mergeImportedPayload(
  current: PersistedState,
  payload: ExportPayload
): MergeResult {
  const nextDecks: Deck[] = [...current.decks];
  const nextClozeNotes: ClozeNote[] = [...current.clozeNotes];
  const nextCards: Flashcard[] = [...current.cards];

  const usedDeckIds = new Set<string>(nextDecks.map((deck) => deck.id));
  const deckByNormalizedName = new Map<string, Deck>();
  for (const deck of nextDecks) {
    deckByNormalizedName.set(normalizeDeckName(deck.name), deck);
  }

  const deckIdMap = new Map<string, string>();
  let decksAdded = 0;
  let decksMatched = 0;

  for (const importedDeck of payload.decks) {
    const normName = normalizeDeckName(importedDeck.name);
    const existingByName = deckByNormalizedName.get(normName);
    if (existingByName) {
      deckIdMap.set(importedDeck.id, existingByName.id);
      decksMatched += 1;
      continue;
    }

    const finalDeckId = usedDeckIds.has(importedDeck.id)
      ? createUniqueId('deck', usedDeckIds)
      : importedDeck.id;
    usedDeckIds.add(finalDeckId);

    const addedDeck: Deck = {
      ...importedDeck,
      id: finalDeckId,
    };
    nextDecks.push(addedDeck);
    deckByNormalizedName.set(normName, addedDeck);
    deckIdMap.set(importedDeck.id, finalDeckId);
    decksAdded += 1;
  }

  const usedNoteIds = new Set<string>(nextClozeNotes.map((note) => note.id));
  const noteBySignature = new Map<string, ClozeNote>();
  for (const note of nextClozeNotes) {
    noteBySignature.set(clozeNoteSignature(note.deckId, note.sourceText), note);
  }

  const noteIdMap = new Map<string, string>();
  let clozeNotesAdded = 0;
  let clozeNotesMatched = 0;

  for (const importedNote of payload.clozeNotes) {
    const mappedDeckId = deckIdMap.get(importedNote.deckId);
    if (!mappedDeckId) {
      continue;
    }

    const signature = clozeNoteSignature(mappedDeckId, importedNote.sourceText);
    const existingNote = noteBySignature.get(signature);
    if (existingNote) {
      noteIdMap.set(importedNote.id, existingNote.id);
      clozeNotesMatched += 1;
      continue;
    }

    const finalNoteId = usedNoteIds.has(importedNote.id)
      ? createUniqueId('note', usedNoteIds)
      : importedNote.id;
    usedNoteIds.add(finalNoteId);

    const addedNote: ClozeNote = {
      ...importedNote,
      id: finalNoteId,
      deckId: mappedDeckId,
    };
    nextClozeNotes.push(addedNote);
    noteBySignature.set(signature, addedNote);
    noteIdMap.set(importedNote.id, finalNoteId);
    clozeNotesAdded += 1;
  }

  const usedCardIds = new Set<string>(nextCards.map((card) => card.id));
  const normalCardSignatures = new Set<string>();
  const clozeCardSignatures = new Set<string>();

  for (const card of nextCards) {
    if (card.kind === 'normal') {
      normalCardSignatures.add(normalCardSignature(card.deckId, card.question, card.answer));
    } else {
      clozeCardSignatures.add(clozeCardSignature(card.clozeNoteId, card.blankKey));
    }
  }

  let cardsAdded = 0;
  let cardsSkipped = 0;

  for (const importedCard of payload.cards) {
    const mappedDeckId = deckIdMap.get(importedCard.deckId);
    if (!mappedDeckId) {
      cardsSkipped += 1;
      continue;
    }

    if (importedCard.kind === 'normal') {
      const signature = normalCardSignature(
        mappedDeckId,
        importedCard.question,
        importedCard.answer
      );
      if (normalCardSignatures.has(signature)) {
        cardsSkipped += 1;
        continue;
      }

      const finalCardId = usedCardIds.has(importedCard.id)
        ? createUniqueId('card', usedCardIds)
        : importedCard.id;
      usedCardIds.add(finalCardId);
      normalCardSignatures.add(signature);

      nextCards.push({
        ...importedCard,
        id: finalCardId,
        deckId: mappedDeckId,
      });
      cardsAdded += 1;
    } else {
      const mappedNoteId = noteIdMap.get(importedCard.clozeNoteId);
      if (!mappedNoteId) {
        cardsSkipped += 1;
        continue;
      }

      const signature = clozeCardSignature(mappedNoteId, importedCard.blankKey);
      if (clozeCardSignatures.has(signature)) {
        cardsSkipped += 1;
        continue;
      }

      const finalCardId = usedCardIds.has(importedCard.id)
        ? createUniqueId('card', usedCardIds)
        : importedCard.id;
      usedCardIds.add(finalCardId);
      clozeCardSignatures.add(signature);

      nextCards.push({
        ...importedCard,
        id: finalCardId,
        deckId: mappedDeckId,
        clozeNoteId: mappedNoteId,
      });
      cardsAdded += 1;
    }
  }

  return {
    nextState: {
      ...current,
      decks: nextDecks,
      clozeNotes: nextClozeNotes,
      cards: nextCards,
    },
    summary: {
      decksAdded,
      decksMatched,
      clozeNotesAdded,
      clozeNotesMatched,
      cardsAdded,
      cardsSkipped,
    },
  };
}
