import { useMemo, useState } from 'react';
import { BoxBadge } from '../components/BoxBadge.js';
import { ClozeQuestionText } from '../components/ClozeQuestionText.js';
import { EmptyState } from '../components/EmptyState.js';
import { filterCards, isCardDue } from '../domain/leitner.js';
import type { Deck, Flashcard, ReviewFilter } from '../types/models.js';
import { formatDateTime, formatRelativeTimeFromNow } from '../utils/format.js';

interface AllCardsPageProps {
  readonly decks: readonly Deck[];
  readonly cards: readonly Flashcard[];
  readonly now: number;
  readonly onOpenDeck: (deckId: string) => void;
  readonly onGoToDecks: () => void;
}

function isReviewFilter(value: string): value is ReviewFilter {
  return value === 'all' || value === 'due' || value === 'not-due';
}

export function AllCardsPage({
  decks,
  cards,
  now,
  onOpenDeck,
  onGoToDecks,
}: AllCardsPageProps): React.JSX.Element {
  const [searchQuery, setSearchQuery] = useState('');
  const [reviewFilter, setReviewFilter] = useState<ReviewFilter>('all');
  const [deckFilter, setDeckFilter] = useState('all');

  const deckNamesById = useMemo(() => {
    const map = new Map<string, string>();
    for (const deck of decks) {
      map.set(deck.id, deck.name);
    }
    return map;
  }, [decks]);

  const filteredCards = useMemo(
    () => filterCards(cards, searchQuery, reviewFilter, now, deckFilter),
    [cards, searchQuery, reviewFilter, now, deckFilter]
  );

  const hasActiveFilter =
    searchQuery.trim().length > 0 || reviewFilter !== 'all' || deckFilter !== 'all';

  return (
    <section>
      <div className="page-header">
        <div>
          <h1 className="page-title">همه کارت‌ها</h1>
          <p className="page-subtitle">
            نمایش {filteredCards.length} از {cards.length} کارت
          </p>
        </div>
        {hasActiveFilter ? (
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => {
              setSearchQuery('');
              setReviewFilter('all');
              setDeckFilter('all');
            }}
          >
            پاک کردن فیلترها
          </button>
        ) : null}
      </div>

      <div className="filter-bar">
        <div className="field">
          <label htmlFor="all-cards-search" className="field-label">
            جست‌وجو در سوال یا پاسخ
          </label>
          <input
            id="all-cards-search"
            className="input"
            type="search"
            value={searchQuery}
            placeholder="مثلاً: Tehran یا پایتخت"
            onChange={(event) => setSearchQuery(event.target.value)}
          />
        </div>

        <div className="field">
          <label htmlFor="all-cards-status" className="field-label">
            وضعیت مرور
          </label>
          <select
            id="all-cards-status"
            className="select"
            value={reviewFilter}
            onChange={(event) => {
              const nextValue = event.target.value;
              if (isReviewFilter(nextValue)) {
                setReviewFilter(nextValue);
              }
            }}
          >
            <option value="all">همه کارت‌ها</option>
            <option value="due">سررسیدشده</option>
            <option value="not-due">سررسیدنشده</option>
          </select>
        </div>

        <div className="field">
          <label htmlFor="all-cards-deck" className="field-label">
            مجموعه
          </label>
          <select
            id="all-cards-deck"
            className="select"
            value={deckFilter}
            onChange={(event) => setDeckFilter(event.target.value)}
          >
            <option value="all">همه مجموعه‌ها</option>
            {decks.map((deck) => (
              <option key={deck.id} value={deck.id}>
                {deck.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {cards.length === 0 ? (
        <EmptyState
          title="هیچ کارتی وجود ندارد"
          description="ابتدا یک مجموعه بسازید و اولین فلش‌کارت خود را اضافه کنید."
          actionLabel="رفتن به مجموعه‌ها"
          onAction={onGoToDecks}
        />
      ) : filteredCards.length === 0 ? (
        <EmptyState
          title="کارتی با این شرایط پیدا نشد"
          description="عبارت جست‌وجو یا فیلتر وضعیت را تغییر دهید؛ داده‌های اصلی شما دست‌نخورده باقی مانده‌اند."
          actionLabel="پاک کردن فیلترها"
          onAction={() => {
            setSearchQuery('');
            setReviewFilter('all');
            setDeckFilter('all');
          }}
        />
      ) : (
        <div className="stack">
          {filteredCards.map((card, index) => {
            const due = isCardDue(card, now);
            const deckName = deckNamesById.get(card.deckId) ?? 'مجموعه نامشخص';

            return (
              <article
                key={card.id}
                className={`card-item is-box-${card.box}`}
                style={{ animationDelay: `${Math.min(index, 8) * 35}ms` }}
              >
                <div className="row-between">
                  <div className="row">
                    <BoxBadge box={card.box} />
                    <span className={`badge ${due ? 'badge-primary' : 'badge-neutral'}`}>
                      {due
                        ? 'سررسیدشده'
                        : `مرور: ${formatRelativeTimeFromNow(card.nextReviewAt, now)}`}
                    </span>
                    <span className="badge badge-neutral">
                      {card.kind === 'cloze' ? 'جای‌خالی' : 'معمولی'}
                    </span>
                    <span className="badge badge-warning">{deckName}</span>
                  </div>

                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => onOpenDeck(card.deckId)}
                  >
                    مشاهده مجموعه ←
                  </button>
                </div>

                <div className="card-item-qa">
                  <div className="qa-block">
                    <span className="qa-label">سوال</span>
                    <p className="qa-text">
                      <ClozeQuestionText text={card.question} isCloze={card.kind === 'cloze'} />
                    </p>
                  </div>
                  <div className="qa-block">
                    <span className="qa-label">پاسخ</span>
                    <p className="qa-text">{card.answer}</p>
                  </div>
                </div>

                <span className="field-hint">زمان مرور بعدی: {formatDateTime(card.nextReviewAt)}</span>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
