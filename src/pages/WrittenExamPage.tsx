import { useMemo, useState } from 'react';
import { ClozeQuestionText } from '../components/ClozeQuestionText.js';
import { EmptyState } from '../components/EmptyState.js';
import { IconCheck, IconX } from '../components/Icons.js';
import {
  advanceWrittenExam,
  createWrittenExamSession,
  evaluateExamAnswer,
  type ExamAnswerEvaluation,
  getCurrentExamCardId,
} from '../domain/exam.js';
import type { Deck, Flashcard, WrittenExamSession } from '../types/models.js';

interface WrittenExamPageProps {
  readonly deck: Deck;
  readonly deckCards: readonly Flashcard[];
  readonly onExit: () => void;
}

export function WrittenExamPage({
  deck,
  deckCards,
  onExit,
}: WrittenExamPageProps): React.JSX.Element {
  const [session, setSession] = useState<WrittenExamSession | null>(() =>
    createWrittenExamSession(deck, deckCards)
  );
  const [userInput, setUserInput] = useState('');
  const [evaluation, setEvaluation] = useState<ExamAnswerEvaluation | null>(null);

  const cardsById = useMemo(() => {
    const map = new Map<string, Flashcard>();
    for (const card of deckCards) {
      map.set(card.id, card);
    }
    return map;
  }, [deckCards]);

  if (!session) {
    return (
      <EmptyState
        title="کارتی برای آزمون نوشتاری وجود ندارد"
        description="ابتدا حداقل یک کارت به این مجموعه اضافه کنید."
        actionLabel="بازگشت"
        onAction={onExit}
      />
    );
  }

  if (session.status === 'finished') {
    return (
      <section className="stack">
        <div className="study-card">
          <div className="stack-sm" style={{ textAlign: 'center' }}>
            <span className="badge badge-primary" style={{ alignSelf: 'center' }}>
              پایان آزمون نوشتاری (تمرینی)
            </span>
            <h1 className="page-title">{session.deckName}</h1>
            <p className="page-subtitle">
              این آزمون تمرینی مستقل است و هیچ تغییری در جعبه یا زمان مرور کارت‌ها ایجاد نکرد.
            </p>
          </div>

          <div className="summary-grid">
            <div className="stat-tile">
              <span className="stat-value" style={{ color: 'var(--color-success)' }}>
                {session.correctCount}
              </span>
              <span className="stat-label">پاسخ درست</span>
            </div>
            <div className="stat-tile">
              <span className="stat-value" style={{ color: 'var(--color-danger)' }}>
                {session.wrongCount}
              </span>
              <span className="stat-label">پاسخ غلط</span>
            </div>
          </div>

          {session.mistakes.length > 0 ? (
            <div className="stack-sm">
              <h2 className="deck-card-title">مرور اشتباهات ({session.mistakes.length})</h2>
              {session.mistakes.map((mistake, index) => (
                <div key={`${mistake.cardId}_${index}`} className="card-item">
                  <div className="qa-block">
                    <span className="qa-label">سوال</span>
                    <p className="qa-text">{mistake.question}</p>
                  </div>
                  <div className="card-item-qa">
                    <div className="qa-block">
                      <span className="qa-label">پاسخ شما</span>
                      <p className="qa-text" style={{ color: 'var(--color-danger)' }}>
                        {mistake.userAnswer.length > 0 ? mistake.userAnswer : '(خالی)'}
                      </p>
                    </div>
                    <div className="qa-block">
                      <span className="qa-label">پاسخ درست</span>
                      <p className="qa-text" style={{ color: 'var(--color-success)' }}>
                        {mistake.correctAnswer}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p style={{ textAlign: 'center', color: 'var(--color-success)', fontWeight: 700 }}>
              آفرین! به تمام سوال‌ها پاسخ درست دادید.
            </p>
          )}

          <div className="study-actions">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                setSession(createWrittenExamSession(deck, deckCards));
                setUserInput('');
                setEvaluation(null);
              }}
            >
              آزمون دوباره
            </button>
            <button type="button" className="btn btn-secondary" onClick={onExit}>
              بازگشت به مجموعه‌ها
            </button>
          </div>
        </div>
      </section>
    );
  }

  const currentCardId = getCurrentExamCardId(session);
  const currentCard = currentCardId ? (cardsById.get(currentCardId) ?? null) : null;

  if (!currentCard) {
    return (
      <EmptyState
        title="کارت جاری یافت نشد"
        description="ممکن است کارت در حال آزمون حذف شده باشد."
        actionLabel="بازگشت"
        onAction={onExit}
      />
    );
  }

  const handleCheck = (event: React.FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    if (evaluation) {
      return;
    }
    setEvaluation(evaluateExamAnswer(currentCard, userInput));
  };

  const handleNext = (): void => {
    if (!evaluation) {
      return;
    }
    setSession((prev) => (prev ? advanceWrittenExam(prev, currentCard, evaluation) : null));
    setUserInput('');
    setEvaluation(null);
  };

  return (
    <section>
      <div className="row-between" style={{ marginBottom: '1rem' }}>
        <div className="stack-sm">
          <h1 className="page-title" style={{ fontSize: 'var(--text-xl)' }}>
            آزمون نوشتاری: {session.deckName}
          </h1>
          <span className="field-hint">
            کارت {session.currentIndex + 1} از {session.cardIds.length} · مقایسه بدون فاصله‌های ابتدا و انتها
          </span>
        </div>

        <button type="button" className="btn btn-secondary btn-sm" onClick={onExit}>
          خروج از آزمون
        </button>
      </div>

      <article className="study-card">
        <div className="row-between">
          <span className="badge badge-neutral">جلسه تمرینی مستقل</span>
          <span className="field-hint">
            درست: {session.correctCount} | غلط: {session.wrongCount}
          </span>
        </div>

        <p className="study-prompt" style={{ textAlign: 'center' }}>
          <ClozeQuestionText text={currentCard.question} isCloze={currentCard.kind === 'cloze'} />
        </p>

        <form className="stack" onSubmit={handleCheck}>
          <div className="field">
            <label htmlFor="written-exam-input" className="field-label">
              پاسخ خود را تایپ کنید
            </label>
            <input
              id="written-exam-input"
              className="input"
              type="text"
              value={userInput}
              disabled={evaluation !== null}
              autoFocus
              placeholder="پاسخ..."
              onChange={(event) => setUserInput(event.target.value)}
            />
          </div>

          {evaluation ? (
            <div
              className={`notice ${evaluation.isCorrect ? 'notice-success' : 'notice-error'}`}
              style={{ marginBottom: 0, flexDirection: 'column' }}
            >
              <strong className="row">
                {evaluation.isCorrect ? <IconCheck size={17} /> : <IconX size={17} />}
                <span>{evaluation.isCorrect ? 'پاسخ درست است!' : 'پاسخ نادرست است.'}</span>
              </strong>
              <span>جواب درست: {evaluation.expectedAnswer}</span>
            </div>
          ) : null}

          {!evaluation ? (
            <button type="submit" className="btn btn-primary btn-lg">
              بررسی پاسخ
            </button>
          ) : (
            <button type="button" className="btn btn-primary btn-lg" onClick={handleNext}>
              {session.currentIndex + 1 >= session.cardIds.length ? 'مشاهده نتیجه' : 'کارت بعدی'}
            </button>
          )}
        </form>
      </article>
    </section>
  );
}
