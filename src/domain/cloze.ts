import type { ClozeCard, ClozeNote, Flashcard, Result } from '../types/models.js';
import { createUniqueId } from './id.js';

export const CLOZE_PLACEHOLDER = '_____';

export interface ParsedClozeBlank {
  readonly blankIndex: number;
  readonly blankKey: string;
  readonly answer: string;
  readonly startOffset: number;
  readonly endOffset: number;
  readonly question: string;
  readonly revealedText: string;
}

interface RawSegment {
  readonly type: 'text' | 'blank';
  readonly value: string;
  readonly startOffset: number;
  readonly endOffset: number;
}

function normalizeBlankAnswer(answer: string): string {
  return answer.trim().replace(/\s+/g, ' ').toLowerCase();
}

export function parseClozeText(rawText: string): Result<ParsedClozeBlank[]> {
  const sourceText = rawText.trim();
  if (sourceText.length === 0) {
    return { ok: false, error: 'متن جای‌خالی نمی‌تواند خالی باشد.' };
  }

  const segments: RawSegment[] = [];
  let cursor = 0;

  while (cursor < sourceText.length) {
    const nextOpen = sourceText.indexOf('[[', cursor);
    const nextClose = sourceText.indexOf(']]', cursor);

    if (nextClose !== -1 && (nextOpen === -1 || nextClose < nextOpen)) {
      return {
        ok: false,
        error: 'علامت پایان جای‌خالی (]]) بدون علامت شروع ([[) پیدا شد.',
      };
    }

    if (nextOpen === -1) {
      segments.push({
        type: 'text',
        value: sourceText.slice(cursor),
        startOffset: cursor,
        endOffset: sourceText.length,
      });
      break;
    }

    if (nextOpen > cursor) {
      segments.push({
        type: 'text',
        value: sourceText.slice(cursor, nextOpen),
        startOffset: cursor,
        endOffset: nextOpen,
      });
    }

    const contentStart = nextOpen + 2;
    const closeIndex = sourceText.indexOf(']]', contentStart);
    if (closeIndex === -1) {
      return {
        ok: false,
        error: 'یک جای‌خالی باز شده ([[) بسته نشده است.',
      };
    }

    const nestedOpen = sourceText.indexOf('[[', contentStart);
    if (nestedOpen !== -1 && nestedOpen < closeIndex) {
      return {
        ok: false,
        error: 'جای‌خالی تودرتو مجاز نیست؛ هر [[ باید قبل از [[ بعدی بسته شود.',
      };
    }

    const innerRaw = sourceText.slice(contentStart, closeIndex);
    const trimmedInner = innerRaw.trim();
    if (trimmedInner.length === 0) {
      return {
        ok: false,
        error: 'محتوای داخل [[ ]] نمی‌تواند خالی باشد.',
      };
    }

    segments.push({
      type: 'blank',
      value: trimmedInner,
      startOffset: nextOpen,
      endOffset: closeIndex + 2,
    });

    cursor = closeIndex + 2;
  }

  const blankSegments = segments.filter((segment) => segment.type === 'blank');
  if (blankSegments.length === 0) {
    return {
      ok: false,
      error: 'حداقل یک جای‌خالی با قالب [[پاسخ]] وارد کنید.',
    };
  }

  const revealedText = segments.map((segment) => segment.value).join('');
  const occurrences = new Map<string, number>();
  const blanks: ParsedClozeBlank[] = [];

  let blankIndex = 0;
  for (let i = 0; i < segments.length; i += 1) {
    const current = segments[i];
    if (!current || current.type !== 'blank') {
      continue;
    }

    const normalized = normalizeBlankAnswer(current.value);
    const nextOccurrence = (occurrences.get(normalized) ?? 0) + 1;
    occurrences.set(normalized, nextOccurrence);
    const blankKey = `${normalized}#${nextOccurrence}`;

    const questionParts: string[] = [];
    for (let j = 0; j < segments.length; j += 1) {
      const part = segments[j];
      if (!part) {
        continue;
      }
      questionParts.push(j === i ? CLOZE_PLACEHOLDER : part.value);
    }

    blanks.push({
      blankIndex,
      blankKey,
      answer: current.value,
      startOffset: current.startOffset,
      endOffset: current.endOffset,
      question: questionParts.join(''),
      revealedText,
    });

    blankIndex += 1;
  }

  return { ok: true, value: blanks };
}

export interface ClozeSyncResult {
  readonly updatedNote: ClozeNote;
  readonly updatedCards: readonly ClozeCard[];
  readonly addedCount: number;
  readonly keptCount: number;
  readonly removedCardIds: readonly string[];
}

export function buildClozeCardsForNewNote(
  note: ClozeNote,
  blanks: readonly ParsedClozeBlank[],
  existingCardIds: ReadonlySet<string>,
  now: number
): ClozeCard[] {
  const usedIds = new Set<string>(existingCardIds);
  return blanks.map((blank) => {
    const id = createUniqueId('card', usedIds);
    usedIds.add(id);
    return {
      kind: 'cloze',
      id,
      deckId: note.deckId,
      clozeNoteId: note.id,
      blankKey: blank.blankKey,
      blankIndex: blank.blankIndex,
      question: blank.question,
      answer: blank.answer,
      revealedText: blank.revealedText,
      box: 1,
      nextReviewAt: now,
      createdAt: now,
      updatedAt: now,
    };
  });
}

export function syncClozeNoteEdit(
  note: ClozeNote,
  newSourceText: string,
  allCards: readonly Flashcard[],
  now: number
): Result<ClozeSyncResult> {
  const parsed = parseClozeText(newSourceText);
  if (!parsed.ok) {
    return parsed;
  }

  const trimmedSource = newSourceText.trim();
  const existingNoteCards = allCards.filter(
    (card): card is ClozeCard => card.kind === 'cloze' && card.clozeNoteId === note.id
  );
  const existingByKey = new Map<string, ClozeCard>();
  for (const card of existingNoteCards) {
    existingByKey.set(card.blankKey, card);
  }

  const usedIds = new Set<string>(allCards.map((card) => card.id));
  const keptKeys = new Set<string>();
  const updatedCards: ClozeCard[] = [];
  let addedCount = 0;
  let keptCount = 0;

  for (const blank of parsed.value) {
    const existing = existingByKey.get(blank.blankKey);
    if (existing) {
      keptKeys.add(blank.blankKey);
      keptCount += 1;
      updatedCards.push({
        ...existing,
        blankIndex: blank.blankIndex,
        question: blank.question,
        answer: blank.answer,
        revealedText: blank.revealedText,
        updatedAt: now,
      });
    } else {
      const id = createUniqueId('card', usedIds);
      usedIds.add(id);
      addedCount += 1;
      updatedCards.push({
        kind: 'cloze',
        id,
        deckId: note.deckId,
        clozeNoteId: note.id,
        blankKey: blank.blankKey,
        blankIndex: blank.blankIndex,
        question: blank.question,
        answer: blank.answer,
        revealedText: blank.revealedText,
        box: 1,
        nextReviewAt: now,
        createdAt: now,
        updatedAt: now,
      });
    }
  }

  const removedCardIds = existingNoteCards
    .filter((card) => !keptKeys.has(card.blankKey))
    .map((card) => card.id);

  return {
    ok: true,
    value: {
      updatedNote: {
        ...note,
        sourceText: trimmedSource,
        updatedAt: now,
      },
      updatedCards,
      addedCount,
      keptCount,
      removedCardIds,
    },
  };
}
