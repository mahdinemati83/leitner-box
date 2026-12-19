import { useMemo, useState } from 'react';
import { BoxBadge } from '../components/BoxBadge.js';
import { CardFormModal } from '../components/CardFormModal.js';
import { ClozeFormModal } from '../components/ClozeFormModal.js';
import { ClozeQuestionText } from '../components/ClozeQuestionText.js';
import { ConfirmModal } from '../components/ConfirmModal.js';
import { EmptyState } from '../components/EmptyState.js';
import { IconPen, IconPlay, IconPlus, IconTimer } from '../components/Icons.js';
import { getDueCards, isCardDue } from '../domain/leitner.js';
import type {
  ClozeCard,
  ClozeNote,
  Deck,
  Flashcard,
  NormalCard,
  StudyMode,
} from '../types/models.js';
import { formatDateTime, formatRelativeTimeFromNow } from '../utils/format.js';

interface DeckCardsPageProps {
  readonly deck: Deck;
  readonly deckCards: readonly Flashcard[];
  readonly deckClozeNotes: readonly ClozeNote[];
  readonly now: number;
  readonly onBack: () => void;
  readonly onCreateNormalCard: (deckId: string, question: string, answer: string) => void;
  readonly onUpdateNormalCard: (cardId: string, question: string, answer: string) => void;
  readonly onDeleteCard: (cardId: string) => void;
  readonly onCreateClozeNote: (deckId: string, sourceText: string) => string | null;
  readonly onUpdateClozeNote: (noteId: string, sourceText: string) => string | null;
  readonly onDeleteClozeNote: (noteId: string) => void;
  readonly onStartStudy: (deckId: string, mode: StudyMode) => void;
  readonly onStartExam: (deckId: string) => void;
}

export function DeckCardsPage({
  deck,
  deckCards,
  deckClozeNotes,
  now,
  onBack,
  onCreateNormalCard,
  onUpdateNormalCard,
  onDeleteCard,
  onCreateClozeNote,
  onUpdateClozeNote,
  onDeleteClozeNote,
  onStartStudy,
  onStartExam,
}: DeckCardsPageProps): React.JSX.Element {
  const [creatingNormal, setCreatingNormal] = useState(false);
  const [editingNormal, setEditingNormal] = useState<NormalCard | null>(null);
  const [creatingCloze, setCreatingCloze] = useState(false);
  const [editingClozeNote, setEditingClozeNote] = useState<ClozeNote | null>(null);
  const [deletingCard, setDeletingCard] = useState<NormalCard | null>(null);
  const [deletingClozeNote, setDeletingClozeNote] = useState<ClozeNote | null>(null);

  const dueCount = useMemo(() => getDueCards(deckCards, now).length, [deckCards, now]);

  const notesById = useMemo(() => {
    const map = new Map<string, ClozeNote>();
    for (const note of deckClozeNotes) {
      map.set(note.id, note);
    }
    return map;
  }, [deckClozeNotes]);

  const cardsByNoteId = useMemo(() => {
    const map = new Map<string, ClozeCard[]>();
    for (const card of deckCards) {
      if (card.kind !== 'cloze') continue;
      const list = map.get(card.clozeNoteId);
      if (list) {
        list.push(card);
      } else {
        map.set(card.clozeNoteId, [card]);
      }
    }
    return map;
  }, [deckCards]);

  const editingNoteCards = editingClozeNote ? (cardsByNoteId.get(editingClozeNote.id) ?? []) : [];
  const deletingNoteCardsCount = deletingClozeNote
    ? (cardsByNoteId.get(deletingClozeNote.id)?.length ?? 0)
    : 0;

  return (
    <section>
      <div className="page-header">
        <div>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onBack}>
            → بازگشت به مجموعه‌ها
          </button>
          <h1 className="page-title" style={{ marginTop: '0.25rem' }}>
            {deck.name}
          </h1>
          <p className="page-subtitle">
            {deckCards.length} کارت در مجموع · {dueCount} کارت آماده مرور
          </p>
        </div>

        <div className="header-actions">
          <button type="button" className="btn btn-primary" onClick={() => setCreatingNormal(true)}>
            <IconPlus size={15} />
            <span>کارت معمولی</span>
          </button>
          <button type="button" className="btn btn-soft" onClick={() => setCreatingCloze(true)}>
            <IconPlus size={15} />
            <span>کارت جای‌خالی</span>
          </button>
        </div>
      </div>

      {deckCards.length > 0 ? (
        <div className="row" style={{ marginBottom: '1rem' }}>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => onStartStudy(deck.id, 'normal')}
          >
            <IconPlay size={13} />
            <span>شروع مطالعه عادی</span>
          </button>
          <button
            type="button"
            className="btn btn-soft btn-sm"
            onClick={() => onStartStudy(deck.id, 'timed')}
          >
            <IconTimer size={14} />
            <span>شروع مطالعه زمان‌دار</span>
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => onStartExam(deck.id)}
          >
            <IconPen size={13} />
            <span>آزمون نوشتاری</span>
          </button>
        </div>
      ) : null}

      {deckCards.length === 0 ? (
        <EmptyState
          title="این مجموعه هنوز کارتی ندارد"
          description="یک فلش‌کارت معمولی یا یک کارت جای‌خالی با قالب [[پاسخ]] اضافه کنید."
          actionLabel="افزودن اولین کارت"
          onAction={() => setCreatingNormal(true)}
        />
      ) : (
        <div className="stack">
          {deckCards.map((card, index) => {
            const due = isCardDue(card, now);
            const parentNote = card.kind === 'cloze' ? notesById.get(card.clozeNoteId) : undefined;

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
                  </div>

                  <div className="row">
                    {card.kind === 'normal' ? (
                      <>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => setEditingNormal(card)}
                        >
                          ویرایش
                        </button>
                        <button
                          type="button"
                          className="btn btn-danger-outline btn-sm"
                          onClick={() => setDeletingCard(card)}
                        >
                          حذف
                        </button>
                      </>
                    ) : parentNote ? (
                      <>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => setEditingClozeNote(parentNote)}
                        >
                          ویرایش متن جای‌خالی
                        </button>
                        <button
                          type="button"
                          className="btn btn-danger-outline btn-sm"
                          onClick={() => setDeletingClozeNote(parentNote)}
                        >
                          حذف مجموعه جای‌خالی
                        </button>
                      </>
                    ) : null}
                  </div>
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

                <span className="field-hint">
                  زمان مرور بعدی: {formatDateTime(card.nextReviewAt)}
                  {card.kind === 'cloze' ? ` · کلید یکتا: ${card.blankKey}` : ''}
                </span>
              </article>
            );
          })}
        </div>
      )}

      {creatingNormal ? (
        <CardFormModal
          mode="create"
          onSubmit={(question, answer) => {
            onCreateNormalCard(deck.id, question, answer);
            setCreatingNormal(false);
          }}
          onCancel={() => setCreatingNormal(false)}
        />
      ) : null}

      {editingNormal ? (
        <CardFormModal
          mode="edit"
          initialCard={editingNormal}
          onSubmit={(question, answer) => {
            onUpdateNormalCard(editingNormal.id, question, answer);
            setEditingNormal(null);
          }}
          onCancel={() => setEditingNormal(null)}
        />
      ) : null}

      {creatingCloze ? (
        <ClozeFormModal
          mode="create"
          onSubmit={(sourceText) => {
            const error = onCreateClozeNote(deck.id, sourceText);
            if (!error) {
              setCreatingCloze(false);
            }
            return error;
          }}
          onCancel={() => setCreatingCloze(false)}
        />
      ) : null}

      {editingClozeNote ? (
        <ClozeFormModal
          mode="edit"
          initialNote={editingClozeNote}
          existingNoteCards={editingNoteCards}
          onSubmit={(sourceText) => {
            const error = onUpdateClozeNote(editingClozeNote.id, sourceText);
            if (!error) {
              setEditingClozeNote(null);
            }
            return error;
          }}
          onCancel={() => setEditingClozeNote(null)}
        />
      ) : null}

      {deletingCard ? (
        <ConfirmModal
          title="حذف فلش‌کارت"
          description="آیا از حذف این فلش‌کارت مطمئن هستید؟ این عمل قابل بازگشت نیست."
          confirmLabel="بله، حذف شود"
          destructive
          onConfirm={() => {
            onDeleteCard(deletingCard.id);
            setDeletingCard(null);
          }}
          onCancel={() => setDeletingCard(null)}
        />
      ) : null}

      {deletingClozeNote ? (
        <ConfirmModal
          title="حذف کارت‌های جای‌خالی"
          description={`این متن شامل ${deletingNoteCardsCount} کارت جای‌خالی است. با حذف آن، همه این کارت‌ها حذف می‌شوند. (اگر فقط می‌خواهید یکی از جای‌خالی‌ها را بردارید، از «ویرایش متن جای‌خالی» استفاده کنید.)`}
          confirmLabel="حذف همه"
          destructive
          onConfirm={() => {
            onDeleteClozeNote(deletingClozeNote.id);
            setDeletingClozeNote(null);
          }}
          onCancel={() => setDeletingClozeNote(null)}
        />
      ) : null}
    </section>
  );
}
