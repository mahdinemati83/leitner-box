import { isBoxNumber } from '../domain/leitner.js';
import type {
  AppSettings,
  BoxNumber,
  CardOutcome,
  ClozeCard,
  ClozeNote,
  Deck,
  ExportPayload,
  Flashcard,
  NormalCard,
  PersistedState,
  Result,
  ScheduleUnit,
  StudyMode,
  StudySession,
} from '../types/models.js';

export const DEFAULT_SETTINGS: AppSettings = {
  scheduleUnit: 'days',
};

export function createEmptyState(): PersistedState {
  return {
    version: 1,
    decks: [],
    clozeNotes: [],
    cards: [],
    activeSession: null,
    settings: DEFAULT_SETTINGS,
  };
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function isNonNegativeInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0;
}

function isScheduleUnit(value: unknown): value is ScheduleUnit {
  return value === 'days' || value === 'minutes';
}

function isStudyMode(value: unknown): value is StudyMode {
  return value === 'normal' || value === 'timed';
}

export function parseDeck(value: unknown): Deck | null {
  if (!isPlainObject(value)) {
    return null;
  }
  const id = value['id'];
  const name = value['name'];
  const createdAt = value['createdAt'];
  const updatedAt = value['updatedAt'];
  if (
    !isNonEmptyString(id) ||
    !isNonEmptyString(name) ||
    !isFiniteNumber(createdAt) ||
    !isFiniteNumber(updatedAt)
  ) {
    return null;
  }
  return {
    id: id.trim(),
    name: name.trim(),
    createdAt,
    updatedAt,
  };
}

export function parseClozeNote(value: unknown): ClozeNote | null {
  if (!isPlainObject(value)) {
    return null;
  }
  const id = value['id'];
  const deckId = value['deckId'];
  const sourceText = value['sourceText'];
  const createdAt = value['createdAt'];
  const updatedAt = value['updatedAt'];
  if (
    !isNonEmptyString(id) ||
    !isNonEmptyString(deckId) ||
    !isNonEmptyString(sourceText) ||
    !isFiniteNumber(createdAt) ||
    !isFiniteNumber(updatedAt)
  ) {
    return null;
  }
  return {
    id: id.trim(),
    deckId: deckId.trim(),
    sourceText: sourceText.trim(),
    createdAt,
    updatedAt,
  };
}

function parseNormalCard(value: Record<string, unknown>): NormalCard | null {
  const id = value['id'];
  const deckId = value['deckId'];
  const question = value['question'];
  const answer = value['answer'];
  const box = value['box'];
  const nextReviewAt = value['nextReviewAt'];
  const createdAt = value['createdAt'];
  const updatedAt = value['updatedAt'];
  if (
    !isNonEmptyString(id) ||
    !isNonEmptyString(deckId) ||
    !isNonEmptyString(question) ||
    !isNonEmptyString(answer) ||
    !isBoxNumber(box) ||
    !isFiniteNumber(nextReviewAt) ||
    !isFiniteNumber(createdAt) ||
    !isFiniteNumber(updatedAt)
  ) {
    return null;
  }
  return {
    kind: 'normal',
    id: id.trim(),
    deckId: deckId.trim(),
    question: question.trim(),
    answer: answer.trim(),
    box,
    nextReviewAt,
    createdAt,
    updatedAt,
  };
}

function parseClozeCard(value: Record<string, unknown>): ClozeCard | null {
  const id = value['id'];
  const deckId = value['deckId'];
  const clozeNoteId = value['clozeNoteId'];
  const blankKey = value['blankKey'];
  const blankIndex = value['blankIndex'];
  const question = value['question'];
  const answer = value['answer'];
  const revealedText = value['revealedText'];
  const box = value['box'];
  const nextReviewAt = value['nextReviewAt'];
  const createdAt = value['createdAt'];
  const updatedAt = value['updatedAt'];
  if (
    !isNonEmptyString(id) ||
    !isNonEmptyString(deckId) ||
    !isNonEmptyString(clozeNoteId) ||
    !isNonEmptyString(blankKey) ||
    !isNonNegativeInteger(blankIndex) ||
    !isNonEmptyString(question) ||
    !isNonEmptyString(answer) ||
    !isNonEmptyString(revealedText) ||
    !isBoxNumber(box) ||
    !isFiniteNumber(nextReviewAt) ||
    !isFiniteNumber(createdAt) ||
    !isFiniteNumber(updatedAt)
  ) {
    return null;
  }
  return {
    kind: 'cloze',
    id: id.trim(),
    deckId: deckId.trim(),
    clozeNoteId: clozeNoteId.trim(),
    blankKey: blankKey.trim(),
    blankIndex,
    question: question.trim(),
    answer: answer.trim(),
    revealedText: revealedText.trim(),
    box,
    nextReviewAt,
    createdAt,
    updatedAt,
  };
}

export function parseFlashcard(value: unknown): Flashcard | null {
  if (!isPlainObject(value)) {
    return null;
  }
  const kind = value['kind'];
  if (kind === 'cloze') {
    return parseClozeCard(value);
  }
  if (kind === 'normal') {
    return parseNormalCard(value);
  }
  return null;
}

function parseCardOutcome(value: unknown): CardOutcome | null {
  if (!isPlainObject(value)) {
    return null;
  }
  const cardId = value['cardId'];
  const isCorrect = value['isCorrect'];
  const isTimeout = value['isTimeout'];
  const previousBox = value['previousBox'];
  const newBox = value['newBox'];
  const previousNextReviewAt = value['previousNextReviewAt'];
  const newNextReviewAt = value['newNextReviewAt'];
  const answeredAt = value['answeredAt'];

  if (
    !isNonEmptyString(cardId) ||
    typeof isCorrect !== 'boolean' ||
    typeof isTimeout !== 'boolean' ||
    !isBoxNumber(previousBox) ||
    !isBoxNumber(newBox) ||
    !isFiniteNumber(previousNextReviewAt) ||
    !isFiniteNumber(newNextReviewAt) ||
    !isFiniteNumber(answeredAt)
  ) {
    return null;
  }

  const prevBoxTyped: BoxNumber = previousBox;
  const newBoxTyped: BoxNumber = newBox;

  return {
    cardId: cardId.trim(),
    isCorrect,
    isTimeout,
    previousBox: prevBoxTyped,
    newBox: newBoxTyped,
    previousNextReviewAt,
    newNextReviewAt,
    answeredAt,
  };
}

export function parseStudySession(value: unknown): StudySession | null {
  if (!isPlainObject(value)) {
    return null;
  }
  const id = value['id'];
  const deckId = value['deckId'];
  const deckName = value['deckName'];
  const mode = value['mode'];
  const cardIdsRaw = value['cardIds'];
  const currentIndex = value['currentIndex'];
  const correctCount = value['correctCount'];
  const wrongCount = value['wrongCount'];
  const boxChangedCount = value['boxChangedCount'];
  const timedOutCount = value['timedOutCount'];
  const outcomesRaw = value['outcomes'];
  const startedAt = value['startedAt'];
  const status = value['status'];
  const finishedAt = value['finishedAt'];

  if (
    !isNonEmptyString(id) ||
    !isNonEmptyString(deckId) ||
    !isNonEmptyString(deckName) ||
    !isStudyMode(mode) ||
    !Array.isArray(cardIdsRaw) ||
    !isNonNegativeInteger(currentIndex) ||
    !isNonNegativeInteger(correctCount) ||
    !isNonNegativeInteger(wrongCount) ||
    !isNonNegativeInteger(boxChangedCount) ||
    !isNonNegativeInteger(timedOutCount) ||
    !Array.isArray(outcomesRaw) ||
    !isFiniteNumber(startedAt) ||
    (status !== 'active' && status !== 'finished') ||
    (finishedAt !== null && !isFiniteNumber(finishedAt))
  ) {
    return null;
  }

  const cardIds: string[] = [];
  for (const item of cardIdsRaw) {
    if (!isNonEmptyString(item)) {
      return null;
    }
    cardIds.push(item.trim());
  }
  if (cardIds.length === 0) {
    return null;
  }

  const outcomes: CardOutcome[] = [];
  for (const item of outcomesRaw) {
    const parsedOutcome = parseCardOutcome(item);
    if (!parsedOutcome) {
      return null;
    }
    outcomes.push(parsedOutcome);
  }

  if (status === 'active' && currentIndex >= cardIds.length) {
    return null;
  }

  return {
    id: id.trim(),
    deckId: deckId.trim(),
    deckName: deckName.trim(),
    mode,
    cardIds,
    currentIndex,
    correctCount,
    wrongCount,
    boxChangedCount,
    timedOutCount,
    outcomes,
    startedAt,
    status,
    finishedAt,
  };
}

export function parseSettings(value: unknown): AppSettings | null {
  if (!isPlainObject(value)) {
    return null;
  }
  const scheduleUnit = value['scheduleUnit'];
  if (!isScheduleUnit(scheduleUnit)) {
    return null;
  }
  return { scheduleUnit };
}

export interface RecoverStateResult {
  readonly state: PersistedState;
  readonly warning: string | null;
}

export function parseStoredStateJson(raw: string | null): RecoverStateResult {
  if (raw === null || raw.trim().length === 0) {
    return { state: createEmptyState(), warning: null };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return {
      state: createEmptyState(),
      warning: 'داده ذخیره‌شده در مرورگر نامعتبر (JSON خراب) بود و برنامه با وضعیت خالی راه‌اندازی شد.',
    };
  }

  if (!isPlainObject(parsed) || parsed['version'] !== 1) {
    return {
      state: createEmptyState(),
      warning: 'ساختار یا نسخه داده ذخیره‌شده معتبر نبود؛ برنامه با وضعیت خالی راه‌اندازی شد.',
    };
  }

  const issues: string[] = [];

  const decksRaw = parsed['decks'];
  const decks: Deck[] = [];
  const deckIds = new Set<string>();
  if (Array.isArray(decksRaw)) {
    for (const item of decksRaw) {
      const deck = parseDeck(item);
      if (!deck || deckIds.has(deck.id)) {
        issues.push('مجموعه نامعتبر');
        continue;
      }
      deckIds.add(deck.id);
      decks.push(deck);
    }
  } else {
    issues.push('فهرست مجموعه‌ها نامعتبر');
  }

  const notesRaw = parsed['clozeNotes'];
  const clozeNotes: ClozeNote[] = [];
  const noteIds = new Set<string>();
  if (Array.isArray(notesRaw)) {
    for (const item of notesRaw) {
      const note = parseClozeNote(item);
      if (!note || noteIds.has(note.id) || !deckIds.has(note.deckId)) {
        issues.push('یادداشت جای‌خالی نامعتبر');
        continue;
      }
      noteIds.add(note.id);
      clozeNotes.push(note);
    }
  } else if (notesRaw !== undefined) {
    issues.push('فهرست یادداشت‌های جای‌خالی نامعتبر');
  }

  const cardsRaw = parsed['cards'];
  const cards: Flashcard[] = [];
  const cardIds = new Set<string>();
  if (Array.isArray(cardsRaw)) {
    for (const item of cardsRaw) {
      const card = parseFlashcard(item);
      if (!card || cardIds.has(card.id) || !deckIds.has(card.deckId)) {
        issues.push('کارت نامعتبر');
        continue;
      }
      if (card.kind === 'cloze' && !noteIds.has(card.clozeNoteId)) {
        issues.push('کارت جای‌خالی بدون والد');
        continue;
      }
      cardIds.add(card.id);
      cards.push(card);
    }
  } else {
    issues.push('فهرست کارت‌ها نامعتبر');
  }

  const settings = parseSettings(parsed['settings']) ?? DEFAULT_SETTINGS;
  if (parsed['settings'] !== undefined && parseSettings(parsed['settings']) === null) {
    issues.push('تنظیمات نامعتبر');
  }

  let activeSession: StudySession | null = null;
  const sessionRaw = parsed['activeSession'];
  if (sessionRaw !== null && sessionRaw !== undefined) {
    const parsedSession = parseStudySession(sessionRaw);
    if (!parsedSession) {
      issues.push('جلسه مطالعه نامعتبر');
    } else if (
      !deckIds.has(parsedSession.deckId) ||
      !parsedSession.cardIds.every((id) => cardIds.has(id))
    ) {
      issues.push('جلسه مطالعه ناهمخوان با کارت‌ها');
    } else if (parsedSession.status === 'active') {
      activeSession = parsedSession;
    }
  }

  const warning =
    issues.length > 0
      ? `بخشی از داده‌های ذخیره‌شده خراب یا ناقص بود (${issues.length} مورد) و برای جلوگیری از خطا نادیده گرفته شد.`
      : null;

  return {
    state: {
      version: 1,
      decks,
      clozeNotes,
      cards,
      activeSession,
      settings,
    },
    warning,
  };
}

export function parseExportPayloadJson(raw: string): Result<ExportPayload> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, error: 'فایل انتخاب‌شده JSON معتبر نیست.' };
  }

  if (!isPlainObject(parsed)) {
    return { ok: false, error: 'ساختار ریشه فایل JSON باید یک شیء معتبر باشد.' };
  }

  if (parsed['version'] !== 1) {
    return { ok: false, error: 'نسخه فایل JSON پشتیبانی نمی‌شود (نسخه مورد انتظار: 1).' };
  }

  const exportedAt = parsed['exportedAt'];
  if (!isFiniteNumber(exportedAt)) {
    return { ok: false, error: 'فیلد زمان خروجی (exportedAt) در فایل JSON نامعتبر است.' };
  }

  const decksRaw = parsed['decks'];
  const cardsRaw = parsed['cards'];
  const notesRaw = parsed['clozeNotes'];

  if (!Array.isArray(decksRaw) || !Array.isArray(cardsRaw) || !Array.isArray(notesRaw)) {
    return {
      ok: false,
      error: 'فایل JSON باید شامل آرایه‌های معتبر decks، clozeNotes و cards باشد.',
    };
  }

  const decks: Deck[] = [];
  const deckIds = new Set<string>();
  for (let i = 0; i < decksRaw.length; i += 1) {
    const deck = parseDeck(decksRaw[i]);
    if (!deck) {
      return { ok: false, error: `مجموعه شماره ${i + 1} در فایل JSON نامعتبر است.` };
    }
    if (deckIds.has(deck.id)) {
      return { ok: false, error: `شناسه مجموعه تکراری در فایل JSON یافت شد (${deck.id}).` };
    }
    deckIds.add(deck.id);
    decks.push(deck);
  }

  const clozeNotes: ClozeNote[] = [];
  const noteIds = new Set<string>();
  for (let i = 0; i < notesRaw.length; i += 1) {
    const note = parseClozeNote(notesRaw[i]);
    if (!note) {
      return { ok: false, error: `یادداشت جای‌خالی شماره ${i + 1} نامعتبر است.` };
    }
    if (noteIds.has(note.id)) {
      return { ok: false, error: `شناسه یادداشت جای‌خالی تکراری است (${note.id}).` };
    }
    if (!deckIds.has(note.deckId)) {
      return { ok: false, error: `یادداشت جای‌خالی شماره ${i + 1} به مجموعه ناموجود اشاره دارد.` };
    }
    noteIds.add(note.id);
    clozeNotes.push(note);
  }

  const cards: Flashcard[] = [];
  const cardIds = new Set<string>();
  for (let i = 0; i < cardsRaw.length; i += 1) {
    const card = parseFlashcard(cardsRaw[i]);
    if (!card) {
      return { ok: false, error: `کارت شماره ${i + 1} در فایل JSON ناقص یا نامعتبر است.` };
    }
    if (cardIds.has(card.id)) {
      return { ok: false, error: `شناسه کارت تکراری در فایل JSON یافت شد (${card.id}).` };
    }
    if (!deckIds.has(card.deckId)) {
      return { ok: false, error: `کارت شماره ${i + 1} به مجموعه ناموجود اشاره دارد.` };
    }
    if (card.kind === 'cloze' && !noteIds.has(card.clozeNoteId)) {
      return {
        ok: false,
        error: `کارت جای‌خالی شماره ${i + 1} به یادداشت والد ناموجود اشاره دارد.`,
      };
    }
    cardIds.add(card.id);
    cards.push(card);
  }

  return {
    ok: true,
    value: {
      version: 1,
      exportedAt,
      decks,
      clozeNotes,
      cards,
    },
  };
}
