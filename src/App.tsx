import { useCallback, useEffect, useState } from 'react';
import { AppHeader } from './components/AppHeader.js';
import { ConfirmModal } from './components/ConfirmModal.js';
import { EmptyState } from './components/EmptyState.js';
import { NoticeBanner } from './components/NoticeBanner.js';
import { buildClozeCardsForNewNote, parseClozeText, syncClozeNoteEdit } from './domain/cloze.js';
import { createUniqueId } from './domain/id.js';
import { getNearestNextReviewAt } from './domain/leitner.js';
import {
  createStudySession,
  EMPTY_STUDY_HISTORY,
  finishSessionEarly,
  pushUndoEntry,
  recordSessionAnswer,
  redoLastAnswer,
  removeCardsFromActiveSession,
  undoLastAnswer,
} from './domain/study.js';
import { AllCardsPage } from './pages/AllCardsPage.js';
import { DeckCardsPage } from './pages/DeckCardsPage.js';
import { DecksPage } from './pages/DecksPage.js';
import { SettingsPage } from './pages/SettingsPage.js';
import { StudySessionPage } from './pages/StudySessionPage.js';
import { WrittenExamPage } from './pages/WrittenExamPage.js';
import { mergeImportedPayload, type MergeSummary } from './storage/jsonTransfer.js';
import { parseExportPayloadJson } from './storage/schema.js';
import { loadPersistedState, savePersistedState } from './storage/storage.js';
import type {
  ClozeNote,
  Deck,
  NormalCard,
  PageRoute,
  PersistedState,
  ScheduleUnit,
  StudyHistory,
  StudyMode,
  StudySession,
} from './types/models.js';
import { formatDateTime, formatRelativeTimeFromNow } from './utils/format.js';

function parseHashRoute(hash: string): PageRoute {
  const cleaned = hash.replace(/^#\/?/, '').trim();
  if (cleaned === 'all-cards') {
    return { page: 'all-cards' };
  }
  if (cleaned === 'study') {
    return { page: 'study' };
  }
  if (cleaned === 'settings') {
    return { page: 'settings' };
  }
  if (cleaned.startsWith('deck/')) {
    const deckId = decodeURIComponent(cleaned.slice('deck/'.length));
    if (deckId.length > 0) {
      return { page: 'deck-cards', deckId };
    }
  }
  if (cleaned.startsWith('exam/')) {
    const deckId = decodeURIComponent(cleaned.slice('exam/'.length));
    if (deckId.length > 0) {
      return { page: 'exam', deckId };
    }
  }
  return { page: 'decks' };
}

function serializeRouteHash(route: PageRoute): string {
  switch (route.page) {
    case 'decks':
      return '#decks';
    case 'all-cards':
      return '#all-cards';
    case 'study':
      return '#study';
    case 'settings':
      return '#settings';
    case 'deck-cards':
      return `#deck/${encodeURIComponent(route.deckId)}`;
    case 'exam':
      return `#exam/${encodeURIComponent(route.deckId)}`;
  }
}

interface PendingStudyStart {
  readonly deckId: string;
  readonly mode: StudyMode;
}

export function App(): React.JSX.Element {
  const [initialLoad] = useState(() => loadPersistedState());
  const [state, setState] = useState<PersistedState>(initialLoad.state);
  const [storageNotice, setStorageNotice] = useState<string | null>(initialLoad.warning);
  const [appNotice, setAppNotice] = useState<{
    readonly tone: 'info' | 'warning' | 'error' | 'success';
    readonly message: string;
  } | null>(null);

  const [route, setRoute] = useState<PageRoute>(() => parseHashRoute(window.location.hash));
  const [studyHistory, setStudyHistory] = useState<StudyHistory>(EMPTY_STUDY_HISTORY);
  const [summarySession, setSummarySession] = useState<StudySession | null>(null);
  const [pendingStart, setPendingStart] = useState<PendingStudyStart | null>(null);
  const [now, setNow] = useState<number>(() => Date.now());

  useEffect(() => {
    const persistError = savePersistedState(state);
    if (persistError) {
      setStorageNotice(persistError);
    }
  }, [state]);

  useEffect(() => {
    const handleHashChange = (): void => {
      setRoute(parseHashRoute(window.location.hash));
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  useEffect(() => {
    const tickId = window.setInterval(() => {
      setNow(Date.now());
    }, 15_000);
    return () => window.clearInterval(tickId);
  }, []);

  const navigate = useCallback((nextRoute: PageRoute): void => {
    const nextHash = serializeRouteHash(nextRoute);
    if (window.location.hash !== nextHash) {
      window.location.hash = nextHash;
    }
    setRoute(nextRoute);
    setAppNotice(null);
  }, []);

  const handleCreateDeck = useCallback((name: string): void => {
    const timestamp = Date.now();
    setState((prev) => {
      const existingIds = new Set(prev.decks.map((deck) => deck.id));
      const newDeck: Deck = {
        id: createUniqueId('deck', existingIds),
        name,
        createdAt: timestamp,
        updatedAt: timestamp,
      };
      return {
        ...prev,
        decks: [...prev.decks, newDeck],
      };
    });
    setNow(timestamp);
  }, []);

  const handleRenameDeck = useCallback((deckId: string, newName: string): void => {
    const timestamp = Date.now();
    setState((prev) => ({
      ...prev,
      decks: prev.decks.map((deck) =>
        deck.id === deckId ? { ...deck, name: newName, updatedAt: timestamp } : deck
      ),
      activeSession:
        prev.activeSession && prev.activeSession.deckId === deckId
          ? { ...prev.activeSession, deckName: newName }
          : prev.activeSession,
    }));
  }, []);

  const handleDeleteDeck = useCallback(
    (deckId: string): void => {
      const deletesActiveSession = state.activeSession?.deckId === deckId;
      setState((prev) => ({
        ...prev,
        decks: prev.decks.filter((deck) => deck.id !== deckId),
        clozeNotes: prev.clozeNotes.filter((note) => note.deckId !== deckId),
        cards: prev.cards.filter((card) => card.deckId !== deckId),
        activeSession:
          prev.activeSession && prev.activeSession.deckId === deckId ? null : prev.activeSession,
      }));
      if (deletesActiveSession) {
        setStudyHistory(EMPTY_STUDY_HISTORY);
      }
      if (
        (route.page === 'deck-cards' || route.page === 'exam') &&
        route.deckId === deckId
      ) {
        navigate({ page: 'decks' });
      }
    },
    [navigate, route, state.activeSession]
  );

  const handleCreateNormalCard = useCallback(
    (deckId: string, question: string, answer: string): void => {
      const timestamp = Date.now();
      setState((prev) => {
        const existingIds = new Set(prev.cards.map((card) => card.id));
        const newCard: NormalCard = {
          kind: 'normal',
          id: createUniqueId('card', existingIds),
          deckId,
          question,
          answer,
          box: 1,
          nextReviewAt: timestamp,
          createdAt: timestamp,
          updatedAt: timestamp,
        };
        return {
          ...prev,
          cards: [...prev.cards, newCard],
        };
      });
      setNow(timestamp);
    },
    []
  );

  const handleUpdateNormalCard = useCallback(
    (cardId: string, question: string, answer: string): void => {
      const timestamp = Date.now();
      setState((prev) => ({
        ...prev,
        cards: prev.cards.map((card) =>
          card.kind === 'normal' && card.id === cardId
            ? { ...card, question, answer, updatedAt: timestamp }
            : card
        ),
      }));
    },
    []
  );

  const handleDeleteCard = useCallback((cardId: string): void => {
    const timestamp = Date.now();
    setState((prev) => {
      const removed = new Set([cardId]);
      const nextSession = removeCardsFromActiveSession(prev.activeSession, removed, timestamp);
      return {
        ...prev,
        cards: prev.cards.filter((card) => card.id !== cardId),
        activeSession: nextSession,
      };
    });
    setStudyHistory(EMPTY_STUDY_HISTORY);
  }, []);

  const handleCreateClozeNote = useCallback((deckId: string, sourceText: string): string | null => {
    const parsed = parseClozeText(sourceText);
    if (!parsed.ok) {
      return parsed.error;
    }
    const timestamp = Date.now();
    setState((prev) => {
      const noteIds = new Set(prev.clozeNotes.map((note) => note.id));
      const newNote: ClozeNote = {
        id: createUniqueId('note', noteIds),
        deckId,
        sourceText: sourceText.trim(),
        createdAt: timestamp,
        updatedAt: timestamp,
      };
      const existingCardIds = new Set(prev.cards.map((card) => card.id));
      const newCards = buildClozeCardsForNewNote(newNote, parsed.value, existingCardIds, timestamp);
      return {
        ...prev,
        clozeNotes: [...prev.clozeNotes, newNote],
        cards: [...prev.cards, ...newCards],
      };
    });
    setNow(timestamp);
    return null;
  }, []);

  const handleUpdateClozeNote = useCallback(
    (noteId: string, sourceText: string): string | null => {
      const note = state.clozeNotes.find((item) => item.id === noteId);
      if (!note) {
        return 'یادداشت جای‌خالی پیدا نشد.';
      }
      const timestamp = Date.now();
      const synced = syncClozeNoteEdit(note, sourceText, state.cards, timestamp);
      if (!synced.ok) {
        return synced.error;
      }

      const removedSet = new Set(synced.value.removedCardIds);
      setState((prev) => {
        const untouchedCards = prev.cards.filter(
          (card) => !(card.kind === 'cloze' && card.clozeNoteId === noteId)
        );
        return {
          ...prev,
          clozeNotes: prev.clozeNotes.map((item) =>
            item.id === noteId ? synced.value.updatedNote : item
          ),
          cards: [...untouchedCards, ...synced.value.updatedCards],
          activeSession: removeCardsFromActiveSession(prev.activeSession, removedSet, timestamp),
        };
      });
      if (removedSet.size > 0) {
        setStudyHistory(EMPTY_STUDY_HISTORY);
      }
      setNow(timestamp);
      return null;
    },
    [state.cards, state.clozeNotes]
  );

  const handleDeleteClozeNote = useCallback((noteId: string): void => {
    const timestamp = Date.now();
    setState((prev) => {
      const removedIds = new Set(
        prev.cards
          .filter((card) => card.kind === 'cloze' && card.clozeNoteId === noteId)
          .map((card) => card.id)
      );
      return {
        ...prev,
        clozeNotes: prev.clozeNotes.filter((note) => note.id !== noteId),
        cards: prev.cards.filter((card) => !removedIds.has(card.id)),
        activeSession: removeCardsFromActiveSession(prev.activeSession, removedIds, timestamp),
      };
    });
    setStudyHistory(EMPTY_STUDY_HISTORY);
  }, []);

  const startNewStudySession = useCallback(
    (deckId: string, mode: StudyMode): void => {
      const timestamp = Date.now();
      const deck = state.decks.find((item) => item.id === deckId);
      if (!deck) {
        setAppNotice({ tone: 'error', message: 'مجموعه انتخاب‌شده یافت نشد.' });
        return;
      }

      const deckCards = state.cards.filter((card) => card.deckId === deckId);
      const nextSession = createStudySession(deck, deckCards, mode, timestamp);
      if (!nextSession) {
        const nearest = getNearestNextReviewAt(deckCards, timestamp);
        const message =
          nearest !== null
            ? `در مجموعه «${deck.name}» کارت سررسیدشده‌ای وجود ندارد. نزدیک‌ترین مرور بعدی: ${formatRelativeTimeFromNow(nearest, timestamp)} (${formatDateTime(nearest)}).`
            : `مجموعه «${deck.name}» هنوز کارتی برای مرور ندارد.`;
        setAppNotice({ tone: 'warning', message });
        return;
      }

      setSummarySession(null);
      setStudyHistory(EMPTY_STUDY_HISTORY);
      setState((prev) => ({
        ...prev,
        activeSession: nextSession,
      }));
      setNow(timestamp);
      navigate({ page: 'study' });
    },
    [navigate, state.cards, state.decks]
  );

  const handleRequestStartStudy = useCallback(
    (deckId: string, mode: StudyMode): void => {
      if (state.activeSession && state.activeSession.status === 'active') {
        setPendingStart({ deckId, mode });
        return;
      }
      startNewStudySession(deckId, mode);
    },
    [startNewStudySession, state.activeSession]
  );

  const handleAnswerCard = useCallback(
    (cardId: string, isCorrect: boolean, isTimeout: boolean): void => {
      const timestamp = Date.now();
      const session = state.activeSession;
      if (!session || session.status !== 'active') {
        return;
      }
      const card = state.cards.find((item) => item.id === cardId);
      if (!card) {
        return;
      }

      const result = recordSessionAnswer(
        session,
        card,
        isCorrect,
        isTimeout,
        state.settings.scheduleUnit,
        timestamp
      );
      if (!result) {
        return;
      }

      setState((prev) => ({
        ...prev,
        cards: prev.cards.map((item) => (item.id === cardId ? result.updatedCard : item)),
        activeSession: result.session.status === 'finished' ? null : result.session,
      }));

      if (result.session.status === 'finished') {
        setSummarySession(result.session);
        setStudyHistory(EMPTY_STUDY_HISTORY);
      } else if (result.session.mode === 'normal') {
        setStudyHistory((prev) => pushUndoEntry(prev, result.undoEntry));
      } else {
        setStudyHistory(EMPTY_STUDY_HISTORY);
      }

      setNow(timestamp);
    },
    [state.activeSession, state.cards, state.settings.scheduleUnit]
  );

  const handleFinishEarly = useCallback((): void => {
    const timestamp = Date.now();
    if (!state.activeSession) {
      return;
    }
    const finished = finishSessionEarly(state.activeSession, timestamp);
    setState((prev) => ({
      ...prev,
      activeSession: null,
    }));
    setStudyHistory(EMPTY_STUDY_HISTORY);
    setSummarySession(finished);
    setNow(timestamp);
  }, [state.activeSession]);

  const handleDiscardActiveSession = useCallback((): void => {
    setState((prev) => ({
      ...prev,
      activeSession: null,
    }));
    setStudyHistory(EMPTY_STUDY_HISTORY);
  }, []);

  const handleUndo = useCallback((): void => {
    const stepped = undoLastAnswer(studyHistory);
    if (!stepped) {
      return;
    }
    setStudyHistory(stepped.history);
    setState((prev) => ({
      ...prev,
      cards: prev.cards.map((card) => (card.id === stepped.card.id ? stepped.card : card)),
      activeSession: stepped.session,
    }));
  }, [studyHistory]);

  const handleRedo = useCallback((): void => {
    const stepped = redoLastAnswer(studyHistory);
    if (!stepped) {
      return;
    }
    setStudyHistory(stepped.history);
    setState((prev) => ({
      ...prev,
      cards: prev.cards.map((card) => (card.id === stepped.card.id ? stepped.card : card)),
      activeSession: stepped.session,
    }));
  }, [studyHistory]);

  const handleChangeScheduleUnit = useCallback((scheduleUnit: ScheduleUnit): void => {
    setState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        scheduleUnit,
      },
    }));
  }, []);

  const handleImportJsonText = useCallback(
    (
      rawJson: string
    ):
      | { readonly ok: true; readonly summary: MergeSummary }
      | { readonly ok: false; readonly error: string } => {
      const parsed = parseExportPayloadJson(rawJson);
      if (!parsed.ok) {
        return parsed;
      }
      const merged = mergeImportedPayload(state, parsed.value);
      setState(merged.nextState);
      setNow(Date.now());
      return { ok: true, summary: merged.summary };
    },
    [state]
  );

  const selectedDeck =
    route.page === 'deck-cards' || route.page === 'exam'
      ? (state.decks.find((deck) => deck.id === route.deckId) ?? null)
      : null;

  const isFocusedPage = route.page === 'study' || route.page === 'exam';

  return (
    <div className="app-shell">
      <AppHeader
        route={route}
        hasActiveSession={Boolean(state.activeSession && state.activeSession.status === 'active')}
        onNavigate={navigate}
      />

      <main className={`app-main ${isFocusedPage ? 'is-focused' : ''}`}>
        {storageNotice ? (
          <NoticeBanner
            tone="warning"
            message={storageNotice}
            onDismiss={() => setStorageNotice(null)}
          />
        ) : null}

        {appNotice ? (
          <NoticeBanner
            tone={appNotice.tone}
            message={appNotice.message}
            onDismiss={() => setAppNotice(null)}
          />
        ) : null}

        {route.page === 'decks' ? (
          <DecksPage
            decks={state.decks}
            cards={state.cards}
            activeSession={state.activeSession}
            now={now}
            onCreateDeck={handleCreateDeck}
            onRenameDeck={handleRenameDeck}
            onDeleteDeck={handleDeleteDeck}
            onOpenDeck={(deckId) => navigate({ page: 'deck-cards', deckId })}
            onStartStudy={handleRequestStartStudy}
            onStartExam={(deckId) => navigate({ page: 'exam', deckId })}
            onContinueSession={() => {
              setSummarySession(null);
              navigate({ page: 'study' });
            }}
            onDiscardSession={handleDiscardActiveSession}
          />
        ) : null}

        {route.page === 'deck-cards' ? (
          selectedDeck ? (
            <DeckCardsPage
              deck={selectedDeck}
              deckCards={state.cards.filter((card) => card.deckId === selectedDeck.id)}
              deckClozeNotes={state.clozeNotes.filter((note) => note.deckId === selectedDeck.id)}
              now={now}
              onBack={() => navigate({ page: 'decks' })}
              onCreateNormalCard={handleCreateNormalCard}
              onUpdateNormalCard={handleUpdateNormalCard}
              onDeleteCard={handleDeleteCard}
              onCreateClozeNote={handleCreateClozeNote}
              onUpdateClozeNote={handleUpdateClozeNote}
              onDeleteClozeNote={handleDeleteClozeNote}
              onStartStudy={handleRequestStartStudy}
              onStartExam={(deckId) => navigate({ page: 'exam', deckId })}
            />
          ) : (
            <EmptyState
              title="مجموعه مورد نظر پیدا نشد"
              description="ممکن است این مجموعه حذف شده باشد یا آدرس صفحه نامعتبر باشد."
              actionLabel="بازگشت به مجموعه‌ها"
              onAction={() => navigate({ page: 'decks' })}
            />
          )
        ) : null}

        {route.page === 'study' ? (
          <StudySessionPage
            decks={state.decks}
            cards={state.cards}
            activeSession={state.activeSession}
            summarySession={summarySession}
            history={studyHistory}
            now={now}
            onStartStudy={handleRequestStartStudy}
            onAnswerCard={handleAnswerCard}
            onFinishEarly={handleFinishEarly}
            onUndo={handleUndo}
            onRedo={handleRedo}
            onCloseSummary={() => setSummarySession(null)}
            onGoToDecks={() => navigate({ page: 'decks' })}
            onOpenDeck={(deckId) => navigate({ page: 'deck-cards', deckId })}
          />
        ) : null}

        {route.page === 'exam' ? (
          selectedDeck ? (
            <WrittenExamPage
              deck={selectedDeck}
              deckCards={state.cards.filter((card) => card.deckId === selectedDeck.id)}
              onExit={() => navigate({ page: 'decks' })}
            />
          ) : (
            <EmptyState
              title="مجموعه آزمون پیدا نشد"
              description="ممکن است این مجموعه حذف شده باشد."
              actionLabel="بازگشت به مجموعه‌ها"
              onAction={() => navigate({ page: 'decks' })}
            />
          )
        ) : null}

        {route.page === 'all-cards' ? (
          <AllCardsPage
            decks={state.decks}
            cards={state.cards}
            now={now}
            onOpenDeck={(deckId) => navigate({ page: 'deck-cards', deckId })}
            onGoToDecks={() => navigate({ page: 'decks' })}
          />
        ) : null}

        {route.page === 'settings' ? (
          <SettingsPage
            state={state}
            onChangeScheduleUnit={handleChangeScheduleUnit}
            onImportJsonText={handleImportJsonText}
          />
        ) : null}
      </main>

      {pendingStart && state.activeSession ? (
        <ConfirmModal
          title="جلسه نیمه‌تمام دیگری فعال است"
          description={`در هر زمان فقط یک جلسه نیمه‌تمام مجاز است. هم‌اکنون یک جلسه فعال برای مجموعه «${state.activeSession.deckName}» دارید. آیا می‌خواهید آن جلسه را ببندید و جلسه جدید را آغاز کنید؟`}
          confirmLabel="بستن قبلی و شروع جدید"
          cancelLabel="ادامه جلسه قبلی"
          onConfirm={() => {
            const target = pendingStart;
            setPendingStart(null);
            startNewStudySession(target.deckId, target.mode);
          }}
          onCancel={() => {
            setPendingStart(null);
            setSummarySession(null);
            navigate({ page: 'study' });
          }}
        />
      ) : null}
    </div>
  );
}
