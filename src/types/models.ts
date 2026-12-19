export type BoxNumber = 1 | 2 | 3 | 4 | 5;

export type ScheduleUnit = 'days' | 'minutes';

export type StudyMode = 'normal' | 'timed';

export type ReviewFilter = 'all' | 'due' | 'not-due';

export interface Deck {
  readonly id: string;
  readonly name: string;
  readonly createdAt: number;
  readonly updatedAt: number;
}

export interface ClozeNote {
  readonly id: string;
  readonly deckId: string;
  readonly sourceText: string;
  readonly createdAt: number;
  readonly updatedAt: number;
}

export interface NormalCard {
  readonly kind: 'normal';
  readonly id: string;
  readonly deckId: string;
  readonly question: string;
  readonly answer: string;
  readonly box: BoxNumber;
  readonly nextReviewAt: number;
  readonly createdAt: number;
  readonly updatedAt: number;
}

export interface ClozeCard {
  readonly kind: 'cloze';
  readonly id: string;
  readonly deckId: string;
  readonly clozeNoteId: string;
  readonly blankKey: string;
  readonly blankIndex: number;
  readonly question: string;
  readonly answer: string;
  readonly revealedText: string;
  readonly box: BoxNumber;
  readonly nextReviewAt: number;
  readonly createdAt: number;
  readonly updatedAt: number;
}

export type Flashcard = NormalCard | ClozeCard;

export interface CardOutcome {
  readonly cardId: string;
  readonly isCorrect: boolean;
  readonly isTimeout: boolean;
  readonly previousBox: BoxNumber;
  readonly newBox: BoxNumber;
  readonly previousNextReviewAt: number;
  readonly newNextReviewAt: number;
  readonly answeredAt: number;
}

export interface StudySession {
  readonly id: string;
  readonly deckId: string;
  readonly deckName: string;
  readonly mode: StudyMode;
  readonly cardIds: readonly string[];
  readonly currentIndex: number;
  readonly correctCount: number;
  readonly wrongCount: number;
  readonly boxChangedCount: number;
  readonly timedOutCount: number;
  readonly outcomes: readonly CardOutcome[];
  readonly startedAt: number;
  readonly status: 'active' | 'finished';
  readonly finishedAt: number | null;
}

export interface AppSettings {
  readonly scheduleUnit: ScheduleUnit;
}

export interface PersistedState {
  readonly version: 1;
  readonly decks: readonly Deck[];
  readonly clozeNotes: readonly ClozeNote[];
  readonly cards: readonly Flashcard[];
  readonly activeSession: StudySession | null;
  readonly settings: AppSettings;
}

export interface ExportPayload {
  readonly version: 1;
  readonly exportedAt: number;
  readonly decks: readonly Deck[];
  readonly clozeNotes: readonly ClozeNote[];
  readonly cards: readonly Flashcard[];
}

export interface StudyUndoEntry {
  readonly previousSession: StudySession;
  readonly previousCard: Flashcard;
  readonly nextSession: StudySession;
  readonly nextCard: Flashcard;
}

export interface StudyHistory {
  readonly undoStack: readonly StudyUndoEntry[];
  readonly redoStack: readonly StudyUndoEntry[];
}

export interface WrittenExamMistake {
  readonly cardId: string;
  readonly question: string;
  readonly userAnswer: string;
  readonly correctAnswer: string;
}

export interface WrittenExamSession {
  readonly deckId: string;
  readonly deckName: string;
  readonly cardIds: readonly string[];
  readonly currentIndex: number;
  readonly correctCount: number;
  readonly wrongCount: number;
  readonly mistakes: readonly WrittenExamMistake[];
  readonly status: 'active' | 'finished';
}

export type PageRoute =
  | { readonly page: 'decks' }
  | { readonly page: 'deck-cards'; readonly deckId: string }
  | { readonly page: 'study' }
  | { readonly page: 'exam'; readonly deckId: string }
  | { readonly page: 'all-cards' }
  | { readonly page: 'settings' };

export type Result<T, E = string> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly error: E };
