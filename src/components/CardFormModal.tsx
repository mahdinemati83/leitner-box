import { useEffect, useState } from 'react';
import { validateNormalCardFields } from '../domain/validation.js';
import type { NormalCard } from '../types/models.js';

interface CardFormModalProps {
  readonly mode: 'create' | 'edit';
  readonly initialCard?: NormalCard;
  readonly onSubmit: (question: string, answer: string) => void;
  readonly onCancel: () => void;
}

export function CardFormModal({
  mode,
  initialCard,
  onSubmit,
  onCancel,
}: CardFormModalProps): React.JSX.Element {
  const [question, setQuestion] = useState<string>(initialCard?.question ?? '');
  const [answer, setAnswer] = useState<string>(initialCard?.answer ?? '');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        onCancel();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onCancel]);

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const validation = validateNormalCardFields(question, answer);
    if (!validation.ok) {
      setError(validation.error);
      return;
    }
    onSubmit(validation.value.question, validation.value.answer);
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="card-form-title"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onCancel();
        }
      }}
    >
      <form className="modal" onSubmit={handleSubmit} noValidate>
        <h2 id="card-form-title" className="modal-title">
          {mode === 'create' ? 'افزودن فلش‌کارت جدید' : 'ویرایش فلش‌کارت'}
        </h2>

        <div className="field">
          <label htmlFor="card-question-input" className="field-label">
            سوال
          </label>
          <textarea
            id="card-question-input"
            className="textarea"
            value={question}
            autoFocus
            placeholder="متن سوال را وارد کنید..."
            onChange={(event) => {
              setQuestion(event.target.value);
              if (error) setError(null);
            }}
          />
        </div>

        <div className="field">
          <label htmlFor="card-answer-input" className="field-label">
            پاسخ
          </label>
          <textarea
            id="card-answer-input"
            className="textarea"
            value={answer}
            placeholder="متن پاسخ را وارد کنید..."
            onChange={(event) => {
              setAnswer(event.target.value);
              if (error) setError(null);
            }}
          />
        </div>

        {error ? (
          <span className="field-error" role="alert">
            {error}
          </span>
        ) : mode === 'create' ? (
          <span className="field-hint">
            کارت جدید در جعبه ۱ ساخته می‌شود و از همان ابتدا قابل مرور است.
          </span>
        ) : null}

        <div className="modal-footer">
          <button type="button" className="btn btn-secondary" onClick={onCancel}>
            انصراف
          </button>
          <button type="submit" className="btn btn-primary">
            {mode === 'create' ? 'ایجاد کارت' : 'ذخیره تغییرات'}
          </button>
        </div>
      </form>
    </div>
  );
}
