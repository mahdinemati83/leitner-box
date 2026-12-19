import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BoxBadge } from '../components/BoxBadge.js';
import { BoxProgressStepper } from '../components/BoxProgressStepper.js';
import { ClozeQuestionText } from '../components/ClozeQuestionText.js';
import { ConfirmModal } from '../components/ConfirmModal.js';
import { EmptyState } from '../components/EmptyState.js';
import { IconCheck, IconPlay, IconRotate, IconTimer, IconX } from '../components/Icons.js';
import { LeitnerBoxesVisual } from '../components/LeitnerBoxesVisual.js';
import { getDueCards, getNearestNextReviewAt } from '../domain/leitner.js';
import {
  computeStudySummary,
  getCurrentSessionCardId,
  TIMED_MODE_DURATION_SECONDS,
  TIMED_MODE_WARNING_SECONDS,
} from '../domain/study.js';
import { useCardTimer } from '../hooks/useCardTimer.js';
import type {
  CardOutcome,
  Deck,
  Flashcard,
  StudyHistory,
  StudyMode,
  StudySession,
} from '../types/models.js';
import { formatDateTime, formatDuration, formatRelativeTimeFromNow } from '../utils/format.js';

const TIMER_RING_RADIUS = 18;
const TIMER_RING_CIRCUMFERENCE = 2 * Math.PI * TIMER_RING_RADIUS;

interface StudySessionPageProps {
  readonly decks: readonly Deck[];
  readonly cards: readonly Flashcard[];
  readonly activeSession: StudySession | null;
  readonly summarySession: StudySession | null;
  readonly history: StudyHistory;
  readonly now: number;
  readonly onStartStudy: (deckId: string, mode: StudyMode) => void;
  readonly onAnswerCard: (cardId: string, isCorrect: boolean, isTimeout: boolean) => void;
  readonly onFinishEarly: () => void;
  readonly onUndo: () => void;
  readonly onRedo: () => void;
  readonly onCloseSummary: () => void;
  readonly onGoToDecks: () => void;
  readonly onOpenDeck: (deckId: string) => void;
}

export function StudySessionPage({
  decks,
  cards,
  activeSession,
  summarySession,
  history,
  now,
  onStartStudy,
  onAnswerCard,
  onFinishEarly,
  onUndo,
  onRedo,
  onCloseSummary,
  onGoToDecks,
  onOpenDeck,
}: StudySessionPageProps): React.JSX.Element {
  const [revealedToken, setRevealedToken] = useState<string | null>(null);
  const [confirmEarlyFinish, setConfirmEarlyFinish] = useState(false);
  const [visibleFeedback, setVisibleFeedback] = useState<CardOutcome | null>(null);
  const submittedTokenRef = useRef<string | null>(null);

  const lastOutcome =
    activeSession && activeSession.outcomes.length > 0
      ? (activeSession.outcomes[activeSession.outcomes.length - 1] ?? null)
      : null;

  useEffect(() => {
    if (!lastOutcome) {
      setVisibleFeedback(null);
      return;
    }
    setVisibleFeedback(lastOutcome);
    const timeoutId = window.setTimeout(() => {
      setVisibleFeedback((current) =>
        current && current.answeredAt === lastOutcome.answeredAt ? null : current
      );
    }, 1800);
    return () => window.clearTimeout(timeoutId);
  }, [lastOutcome]);

  const cardsById = useMemo(() => {
    const map = new Map<string, Flashcard>();
    for (const card of cards) {
      map.set(card.id, card);
    }
    return map;
  }, [cards]);

  const currentCardId = activeSession ? getCurrentSessionCardId(activeSession) : null;
  const currentCard = currentCardId ? (cardsById.get(currentCardId) ?? null) : null;
  const cardToken =
    activeSession && currentCardId
      ? `${activeSession.id}:${currentCardId}:${activeSession.currentIndex}`
      : null;

  useEffect(() => {
    submittedTokenRef.current = null;
  }, [cardToken]);

  const submitAnswerOnce = useCallback(
    (token: string, cardId: string, isCorrect: boolean, isTimeout: boolean): void => {
      if (submittedTokenRef.current === token) {
        return;
      }
      submittedTokenRef.current = token;
      setRevealedToken(null);
      onAnswerCard(cardId, isCorrect, isTimeout);
    },
    [onAnswerCard]
  );

  const handleTimerExpire = useCallback(
    (expiredToken: string): void => {
      if (!cardToken || !currentCardId || expiredToken !== cardToken) {
        return;
      }
      submitAnswerOnce(expiredToken, currentCardId, false, true);
    },
    [cardToken, currentCardId, submitAnswerOnce]
  );

  const isTimedActive = Boolean(
    activeSession && activeSession.status === 'active' && activeSession.mode === 'timed' && currentCard
  );

  const timer = useCardTimer({
    enabled: isTimedActive,
    cardToken: isTimedActive ? cardToken : null,
    durationSeconds: TIMED_MODE_DURATION_SECONDS,
    onExpire: handleTimerExpire,
  });

  if (summarySession) {
    const stats = computeStudySummary(summarySession, Date.now());
    return (
      <section>
        <div className="study-card">
          <div className="stack-sm" style={{ textAlign: 'center' }}>
            <span className="badge badge-success" style={{ alignSelf: 'center' }}>
              پایان جلسه مطالعه
            </span>
            <h1 className="page-title">{summarySession.deckName}</h1>
            <p className="page-subtitle">
              حالت: {summarySession.mode === 'timed' ? 'زمان‌دار ۱۵ ثانیه‌ای' : 'عادی'}
            </p>
          </div>

          <div className="summary-grid">
            <div className="stat-tile">
              <span className="stat-value" style={{ color: 'var(--color-success)' }}>
                {stats.correctCount}
              </span>
              <span className="stat-label">پاسخ درست</span>
            </div>
            <div className="stat-tile">
              <span className="stat-value" style={{ color: 'var(--color-danger)' }}>
                {stats.wrongCount}
              </span>
              <span className="stat-label">پاسخ غلط</span>
            </div>
            <div className="stat-tile">
              <span className="stat-value is-due">{stats.successRatePercent}%</span>
              <span className="stat-label">درصد موفقیت</span>
            </div>
            <div className="stat-tile">
              <span className="stat-value">{stats.boxChangedCount}</span>
              <span className="stat-label">کارت با تغییر جعبه</span>
            </div>
            <div className="stat-tile">
              <span className="stat-value">{formatDuration(stats.durationMs)}</span>
              <span className="stat-label">مدت جلسه</span>
            </div>
            {summarySession.mode === 'timed' ? (
              <div className="stat-tile">
                <span className="stat-value" style={{ color: 'var(--color-warning)' }}>
                  {stats.timedOutCount}
                </span>
                <span className="stat-label">اتمام زمان</span>
              </div>
            ) : null}
          </div>

          <p className="field-hint" style={{ textAlign: 'center' }}>
            پاسخ‌داده‌شده: {stats.totalAnswered} از {stats.totalPlanned} کارت برنامه‌ریزی‌شده
          </p>

          <div className="study-actions">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                onCloseSummary();
                onGoToDecks();
              }}
            >
              بازگشت به مجموعه‌ها
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                const deckId = summarySession.deckId;
                onCloseSummary();
                onOpenDeck(deckId);
              }}
            >
              مشاهده کارت‌های مجموعه
            </button>
          </div>
        </div>
      </section>
    );
  }

  if (!activeSession || activeSession.status !== 'active' || !currentCard || !cardToken) {
    return (
      <section>
        <div className="page-header">
          <div>
            <h1 className="page-title">جلسه مطالعه</h1>
            <p className="page-subtitle">
              یک مجموعه با کارت‌های سررسیدشده انتخاب کنید تا مرور آغاز شود.
            </p>
          </div>
        </div>

        {decks.length === 0 ? (
          <EmptyState
            title="هنوز مجموعه‌ای برای مطالعه وجود ندارد"
            description="ابتدا یک مجموعه بسازید و به آن فلش‌کارت اضافه کنید."
            actionLabel="رفتن به مجموعه‌ها"
            onAction={onGoToDecks}
          />
        ) : (
          <div className="stack">
            {decks.map((deck) => {
              const deckCards = cards.filter((card) => card.deckId === deck.id);
              const dueCards = getDueCards(deckCards, now);
              const nearestNext =
                dueCards.length === 0 ? getNearestNextReviewAt(deckCards, now) : null;

              return (
                <div key={deck.id} className="surface-card row-between">
                  <div className="stack-sm">
                    <strong>{deck.name}</strong>
                    {dueCards.length > 0 ? (
                      <span className="field-hint">{dueCards.length} کارت آماده مرور</span>
                    ) : nearestNext !== null ? (
                      <span className="field-hint">
                        کارت سررسیدشده‌ای نیست. نزدیک‌ترین مرور بعدی:{' '}
                        {formatRelativeTimeFromNow(nearestNext, now)} ({formatDateTime(nearestNext)})
                      </span>
                    ) : (
                      <span className="field-hint">این مجموعه هنوز کارتی ندارد.</span>
                    )}
                  </div>

                  <div className="row">
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      disabled={dueCards.length === 0}
                      onClick={() => onStartStudy(deck.id, 'normal')}
                    >
                      <IconPlay size={13} />
                      <span>مرور عادی</span>
                    </button>
                    <button
                      type="button"
                      className="btn btn-soft btn-sm"
                      disabled={dueCards.length === 0}
                      onClick={() => onStartStudy(deck.id, 'timed')}
                    >
                      <IconTimer size={14} />
                      <span>زمان‌دار (۱۵ ثانیه)</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    );
  }

  const totalCards = activeSession.cardIds.length;
  const answeredCount = activeSession.correctCount + activeSession.wrongCount;
  const progressPercent = totalCards === 0 ? 0 : Math.round((answeredCount / totalCards) * 100);
  const isAnswerRevealed = revealedToken === cardToken;
  const isWarning = isTimedActive && timer.remainingSeconds <= TIMED_MODE_WARNING_SECONDS;

  return (
    <section>
      <div className="row-between" style={{ marginBottom: '1rem' }}>
        <div className="stack-sm">
          <h1 className="page-title" style={{ fontSize: 'var(--text-xl)' }}>
            {activeSession.deckName}
          </h1>
          <span className="field-hint">
            حالت: {activeSession.mode === 'timed' ? 'زمان‌دار ۱۵ ثانیه‌ای' : 'عادی'} · کارت{' '}
            {activeSession.currentIndex + 1} از {totalCards}
          </span>
        </div>

        <div className="row">
          {activeSession.mode === 'normal' ? (
            <>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={history.undoStack.length === 0}
                onClick={() => {
                  setRevealedToken(null);
                  submittedTokenRef.current = null;
                  onUndo();
                }}
              >
                واگرد (Undo)
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={history.redoStack.length === 0}
                onClick={() => {
                  setRevealedToken(null);
                  submittedTokenRef.current = null;
                  onRedo();
                }}
              >
                انجام دوباره (Redo)
              </button>
            </>
          ) : null}
          <button
            type="button"
            className="btn btn-danger-outline btn-sm"
            onClick={() => setConfirmEarlyFinish(true)}
          >
            پایان زودهنگام
          </button>
        </div>
      </div>

      <div className="study-hud">
        <div className="study-hud-tile">
          <div className="study-hud-num">{totalCards}</div>
          <div className="study-hud-lbl">کل کارت‌ها</div>
        </div>
        <div className="study-hud-tile">
          <div className="study-hud-num">{answeredCount}</div>
          <div className="study-hud-lbl">پاسخ‌داده‌شده</div>
        </div>
        <div className="study-hud-tile">
          <div className="study-hud-num is-correct">{activeSession.correctCount}</div>
          <div className="study-hud-lbl">درست</div>
        </div>
        <div className="study-hud-tile">
          <div className="study-hud-num is-wrong">{activeSession.wrongCount}</div>
          <div className="study-hud-lbl">غلط</div>
        </div>
      </div>

      <div className="progress-track" aria-label="پیشرفت جلسه">
        <div className="progress-fill" style={{ width: `${progressPercent}%` }} />
      </div>

      {isTimedActive ? (
        <div
          className={`timer-box ${isWarning ? 'is-warning' : ''}`}
          role="timer"
          aria-live={isWarning ? 'assertive' : 'polite'}
        >
          <div className="row-between">
            <div className="row">
              <svg className="timer-ring" viewBox="0 0 44 44" aria-hidden="true">
                <circle className="timer-ring-bg" cx="22" cy="22" r={TIMER_RING_RADIUS} />
                <circle
                  className="timer-ring-fg"
                  cx="22"
                  cy="22"
                  r={TIMER_RING_RADIUS}
                  strokeDasharray={TIMER_RING_CIRCUMFERENCE}
                  strokeDashoffset={TIMER_RING_CIRCUMFERENCE * (1 - timer.progressRatio)}
                />
              </svg>
              <span className="field-label">
                {isWarning ? 'هشدار: زمان رو به پایان است!' : 'زمان باقی‌مانده برای این کارت'}
              </span>
            </div>
            <span className="timer-value">{timer.remainingSeconds} ثانیه</span>
          </div>
          <div className="timer-track">
            <div
              className="timer-fill"
              style={{ width: `${Math.round(timer.progressRatio * 100)}%` }}
            />
          </div>
        </div>
      ) : null}

      <LeitnerBoxesVisual
        remainingCount={Math.max(0, totalCards - answeredCount)}
        answeredCount={answeredCount}
        totalCount={totalCards}
        lastOutcome={visibleFeedback}
      />

      {visibleFeedback ? (
        <div style={{ textAlign: 'center' }}>
          <span
            key={visibleFeedback.answeredAt}
            className={`feedback-toast ${visibleFeedback.isCorrect ? 'is-correct' : 'is-wrong'}`}
            role="status"
          >
            {visibleFeedback.isCorrect ? <IconCheck size={16} /> : <IconX size={16} />}
            <span>
              {visibleFeedback.isTimeout
                ? `زمان تمام شد — بازگشت به جعبه ${visibleFeedback.newBox}`
                : visibleFeedback.previousBox === visibleFeedback.newBox
                  ? visibleFeedback.isCorrect
                    ? `درست! در جعبه ${visibleFeedback.newBox} باقی ماند`
                    : `غلط! در جعبه ${visibleFeedback.newBox} باقی ماند`
                  : `${visibleFeedback.isCorrect ? 'درست!' : 'غلط!'} جعبه ${visibleFeedback.previousBox} ← جعبه ${visibleFeedback.newBox}`}
            </span>
          </span>
        </div>
      ) : null}

      <div key={cardToken} className="study-card-stage">
        <div className={`study-card-flipper ${isAnswerRevealed ? 'is-flipped' : ''}`}>
          {/* Front Face: Question */}
          <article className="study-face study-face-front" aria-hidden={isAnswerRevealed}>
            <div className="row-between">
              <div className="row">
                <BoxBadge box={currentCard.box} />
                <span className="badge badge-neutral">
                  {currentCard.kind === 'cloze' ? 'کارت جای‌خالی' : 'کارت معمولی'}
                </span>
              </div>
              <BoxProgressStepper currentBox={currentCard.box} />
            </div>

            <div
              className="study-card-body study-card-body-clickable"
              onClick={() => setRevealedToken(cardToken)}
            >
              <span className="qa-label">سوال</span>
              <p className="study-prompt">
                <ClozeQuestionText text={currentCard.question} isCloze={currentCard.kind === 'cloze'} />
              </p>
              <span className="flip-hint">
                <IconRotate size={13} />
                <span>برای دیدن پاسخ روی کارت یا دکمه زیر بزنید</span>
              </span>
            </div>

            <button
              type="button"
              className="btn btn-primary btn-lg"
              onClick={() => setRevealedToken(cardToken)}
            >
              <IconRotate size={17} />
              <span>نمایش پاسخ</span>
            </button>
          </article>

          {/* Back Face: Answer & Rating */}
          <article className="study-face study-face-back" aria-hidden={!isAnswerRevealed}>
            <div className="row-between">
              <div className="row">
                <BoxBadge box={currentCard.box} />
                <span className="badge badge-success">پاسخ</span>
              </div>
              <BoxProgressStepper currentBox={currentCard.box} />
            </div>

            <div className="study-card-body">
              <p className="field-hint">
                <ClozeQuestionText text={currentCard.question} isCloze={currentCard.kind === 'cloze'} />
              </p>
              <div className="study-answer-panel">
                <span className="qa-label">پاسخ درست</span>
                <p className="study-answer-text">{currentCard.answer}</p>
                {currentCard.kind === 'cloze' ? (
                  <p className="field-hint" style={{ marginTop: '0.5rem' }}>
                    جمله کامل: {currentCard.revealedText}
                  </p>
                ) : null}
              </div>
            </div>

            <div className="study-actions">
              <button
                type="button"
                className="btn btn-success btn-lg"
                onClick={() => submitAnswerOnce(cardToken, currentCard.id, true, false)}
              >
                <IconCheck size={18} />
                <span>بلد بودم</span>
              </button>
              <button
                type="button"
                className="btn btn-danger btn-lg"
                onClick={() => submitAnswerOnce(cardToken, currentCard.id, false, false)}
              >
                <IconX size={18} />
                <span>بلد نبودم</span>
              </button>
            </div>
          </article>
        </div>
      </div>

      {confirmEarlyFinish ? (
        <ConfirmModal
          title="پایان زودهنگام جلسه"
          description="آیا می‌خواهید جلسه را هم‌اکنون به پایان برسانید؟ کارت‌های پاسخ‌داده‌نشده هیچ تغییری نمی‌کنند و خلاصه عملکرد شما نمایش داده می‌شود."
          confirmLabel="بله، پایان جلسه"
          onConfirm={() => {
            setConfirmEarlyFinish(false);
            onFinishEarly();
          }}
          onCancel={() => setConfirmEarlyFinish(false)}
        />
      ) : null}
    </section>
  );
}
