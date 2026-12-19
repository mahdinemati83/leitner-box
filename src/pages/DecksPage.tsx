import { useState } from 'react';
import { BoxDistributionBar } from '../components/BoxDistributionBar.js';
import { ConfirmModal } from '../components/ConfirmModal.js';
import { DeckFormModal } from '../components/DeckFormModal.js';
import { EmptyState } from '../components/EmptyState.js';
import { IconLayers, IconPen, IconPlay, IconPlus, IconTimer } from '../components/Icons.js';
import { NoticeBanner } from '../components/NoticeBanner.js';
import { BOX_NUMBERS, getDueCards, getNearestNextReviewAt } from '../domain/leitner.js';
import type { BoxNumber, Deck, Flashcard, StudyMode, StudySession } from '../types/models.js';
import { formatDateTime, formatRelativeTimeFromNow } from '../utils/format.js';

interface DecksPageProps {
  readonly decks: readonly Deck[];
  readonly cards: readonly Flashcard[];
  readonly activeSession: StudySession | null;
  readonly now: number;
  readonly onCreateDeck: (name: string) => void;
  readonly onRenameDeck: (deckId: string, newName: string) => void;
  readonly onDeleteDeck: (deckId: string) => void;
  readonly onOpenDeck: (deckId: string) => void;
  readonly onStartStudy: (deckId: string, mode: StudyMode) => void;
  readonly onStartExam: (deckId: string) => void;
  readonly onContinueSession: () => void;
  readonly onDiscardSession: () => void;
}

export function DecksPage({
  decks,
  cards,
  activeSession,
  now,
  onCreateDeck,
  onRenameDeck,
  onDeleteDeck,
  onOpenDeck,
  onStartStudy,
  onStartExam,
  onContinueSession,
  onDiscardSession,
}: DecksPageProps): React.JSX.Element {
  const [creating, setCreating] = useState(false);
  const [editingDeck, setEditingDeck] = useState<Deck | null>(null);
  const [deletingDeck, setDeletingDeck] = useState<Deck | null>(null);
  const [confirmDiscardSession, setConfirmDiscardSession] = useState(false);

  const cardsByDeck = new Map<string, Flashcard[]>();
  for (const card of cards) {
    const existing = cardsByDeck.get(card.deckId);
    if (existing) {
      existing.push(card);
    } else {
      cardsByDeck.set(card.deckId, [card]);
    }
  }

  const deletingDeckCardsCount = deletingDeck ? (cardsByDeck.get(deletingDeck.id)?.length ?? 0) : 0;
  const deletingDeckHasActiveSession = Boolean(
    deletingDeck && activeSession && activeSession.deckId === deletingDeck.id
  );

  return (
    <section>
      <div className="page-header">
        <div>
          <h1 className="page-title">مجموعه‌ها</h1>
          <p className="page-subtitle">
            مجموعه‌های یادگیری خود را بسازید، کارت‌ها را مدیریت کنید و جلسه مطالعه یا آزمون نوشتاری را آغاز کنید.
          </p>
        </div>
        <div className="header-actions">
          <button type="button" className="btn btn-primary" onClick={() => setCreating(true)}>
            <IconPlus size={16} />
            <span>مجموعه جدید</span>
          </button>
        </div>
      </div>

      {activeSession && activeSession.status === 'active' ? (
        <div className="notice notice-info">
          <div className="stack-sm">
            <strong>
              جلسه نیمه‌تمام فعال برای مجموعه «{activeSession.deckName}» (
              {activeSession.mode === 'timed' ? 'زمان‌دار ۱۵ ثانیه‌ای' : 'عادی'})
            </strong>
            <span>
              پیشرفت: {activeSession.currentIndex} از {activeSession.cardIds.length} کارت — درست:{' '}
              {activeSession.correctCount} | غلط: {activeSession.wrongCount}
            </span>
          </div>
          <div className="row">
            <button type="button" className="btn btn-primary btn-sm" onClick={onContinueSession}>
              ادامه جلسه
            </button>
            <button
              type="button"
              className="btn btn-danger-outline btn-sm"
              onClick={() => setConfirmDiscardSession(true)}
            >
              پایان دادن
            </button>
          </div>
        </div>
      ) : null}

      {decks.length === 0 ? (
        <EmptyState
          title="هنوز هیچ مجموعه‌ای ساخته نشده است"
          description="برای شروع کار با جعبه لایتنر، اولین مجموعه خود را ایجاد کنید و فلش‌کارت‌های معمولی یا جای‌خالی اضافه نمایید."
          actionLabel="ساخت اولین مجموعه"
          onAction={() => setCreating(true)}
        />
      ) : (
        <div className="deck-grid">
          {decks.map((deck, index) => {
            const deckCards = cardsByDeck.get(deck.id) ?? [];
            const dueCards = getDueCards(deckCards, now);
            const nearestNext = dueCards.length === 0 ? getNearestNextReviewAt(deckCards, now) : null;
            const boxCounts: Record<BoxNumber, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
            for (const card of deckCards) {
              boxCounts[card.box] += 1;
            }

            return (
              <div
                key={deck.id}
                className="deck-shell"
                style={{ animationDelay: `${Math.min(index, 6) * 45}ms` }}
              >
                <div className="deck-box-tabs" aria-hidden="true">
                  {BOX_NUMBERS.map((box) => (
                    <span
                      key={box}
                      className={`deck-box-tab is-box-${box} ${boxCounts[box] > 0 ? 'has-cards' : ''}`}
                    />
                  ))}
                </div>
                <article className="deck-card">
                  <div className="row-between">
                    <h2 className="deck-card-title">{deck.name}</h2>
                    <div className="row">
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => setEditingDeck(deck)}
                      >
                        ویرایش
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger-outline btn-sm"
                        onClick={() => setDeletingDeck(deck)}
                      >
                        حذف
                      </button>
                    </div>
                  </div>

                  <div className="deck-stats">
                    <div className="stat-tile">
                      <span className="stat-value">{deckCards.length}</span>
                      <span className="stat-label">کل کارت‌ها</span>
                    </div>
                    <div className="stat-tile">
                      <span className={`stat-value ${dueCards.length > 0 ? 'is-due' : ''}`}>
                        {dueCards.length}
                      </span>
                      <span className="stat-label">آماده مرور</span>
                    </div>
                  </div>

                  <BoxDistributionBar cards={deckCards} />

                  {nearestNext !== null ? (
                    <p className="field-hint">
                      نزدیک‌ترین مرور بعدی: {formatRelativeTimeFromNow(nearestNext, now)} (
                      {formatDateTime(nearestNext)})
                    </p>
                  ) : null}

                  <div className="stack-sm">
                    <div className="row">
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() => onStartStudy(deck.id, 'normal')}
                      >
                        <IconPlay size={13} />
                        <span>مرور عادی</span>
                      </button>
                      <button
                        type="button"
                        className="btn btn-soft btn-sm"
                        onClick={() => onStartStudy(deck.id, 'timed')}
                      >
                        <IconTimer size={14} />
                        <span>زمان‌دار</span>
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        disabled={deckCards.length === 0}
                        onClick={() => onStartExam(deck.id)}
                      >
                        <IconPen size={13} />
                        <span>آزمون نوشتاری</span>
                      </button>
                    </div>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => onOpenDeck(deck.id)}
                    >
                      <IconLayers size={14} />
                      <span>مدیریت فلش‌کارت‌ها ←</span>
                    </button>
                  </div>
                </article>
              </div>
            );
          })}
        </div>
      )}

      {decks.length > 0 && cards.length === 0 ? (
        <div style={{ marginTop: '1rem' }}>
          <NoticeBanner
            tone="warning"
            message="مجموعه ساخته شده، اما هنوز کارتی اضافه نکرده‌اید. روی «مدیریت فلش‌کارت‌ها» بزنید."
          />
        </div>
      ) : null}

      {creating ? (
        <DeckFormModal
          mode="create"
          existingDecks={decks}
          onSubmit={(name) => {
            onCreateDeck(name);
            setCreating(false);
          }}
          onCancel={() => setCreating(false)}
        />
      ) : null}

      {editingDeck ? (
        <DeckFormModal
          mode="edit"
          existingDecks={decks}
          initialDeck={editingDeck}
          onSubmit={(name) => {
            onRenameDeck(editingDeck.id, name);
            setEditingDeck(null);
          }}
          onCancel={() => setEditingDeck(null)}
        />
      ) : null}

      {deletingDeck ? (
        <ConfirmModal
          title={`حذف مجموعه «${deletingDeck.name}»`}
          description={`با حذف این مجموعه، ${deletingDeckCardsCount} کارت مرتبط${
            deletingDeckHasActiveSession ? ' و جلسه نیمه‌تمام فعال آن' : ''
          } نیز برای همیشه حذف می‌شوند. آیا مطمئن هستید؟`}
          confirmLabel="بله، حذف شود"
          destructive
          onConfirm={() => {
            onDeleteDeck(deletingDeck.id);
            setDeletingDeck(null);
          }}
          onCancel={() => setDeletingDeck(null)}
        />
      ) : null}

      {confirmDiscardSession && activeSession ? (
        <ConfirmModal
          title="پایان دادن به جلسه نیمه‌تمام؟"
          description="کارت‌هایی که تا این لحظه پاسخ داده‌اید ذخیره‌شده باقی می‌مانند و کارت‌های پاسخ‌داده‌نشده تغییری نمی‌کنند."
          confirmLabel="پایان جلسه"
          destructive
          onConfirm={() => {
            onDiscardSession();
            setConfirmDiscardSession(false);
          }}
          onCancel={() => setConfirmDiscardSession(false)}
        />
      ) : null}
    </section>
  );
}
