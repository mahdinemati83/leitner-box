import { useEffect, useMemo, useState } from 'react';
import { parseClozeText } from '../domain/cloze.js';
import type { ClozeCard, ClozeNote } from '../types/models.js';

interface ClozeFormModalProps {
  readonly mode: 'create' | 'edit';
  readonly initialNote?: ClozeNote;
  readonly existingNoteCards?: readonly ClozeCard[];
  readonly onSubmit: (sourceText: string) => string | null;
  readonly onCancel: () => void;
}

export function ClozeFormModal({
  mode,
  initialNote,
  existingNoteCards = [],
  onSubmit,
  onCancel,
}: ClozeFormModalProps): React.JSX.Element {
  const [sourceText, setSourceText] = useState<string>(initialNote?.sourceText ?? '');
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        onCancel();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onCancel]);

  const parsedPreview = useMemo(() => {
    if (sourceText.trim().length === 0) {
      return null;
    }
    return parseClozeText(sourceText);
  }, [sourceText]);

  const existingKeys = useMemo(
    () => new Set(existingNoteCards.map((card) => card.blankKey)),
    [existingNoteCards]
  );

  const editDiffSummary = useMemo(() => {
    if (mode !== 'edit' || !parsedPreview || !parsedPreview.ok) {
      return null;
    }
    const nextKeys = new Set(parsedPreview.value.map((blank) => blank.blankKey));
    let kept = 0;
    let added = 0;
    let removed = 0;

    for (const blank of parsedPreview.value) {
      if (existingKeys.has(blank.blankKey)) {
        kept += 1;
      } else {
        added += 1;
      }
    }
    for (const key of existingKeys) {
      if (!nextKeys.has(key)) {
        removed += 1;
      }
    }
    return { kept, added, removed };
  }, [mode, parsedPreview, existingKeys]);

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const result = parseClozeText(sourceText);
    if (!result.ok) {
      setSubmitError(result.error);
      return;
    }
    const error = onSubmit(sourceText);
    if (error) {
      setSubmitError(error);
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cloze-form-title"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onCancel();
        }
      }}
    >
      <form className="modal" onSubmit={handleSubmit} noValidate>
        <h2 id="cloze-form-title" className="modal-title">
          {mode === 'create' ? 'ساخت کارت جای‌خالی (Cloze)' : 'ویرایش کارت جای‌خالی'}
        </h2>

        <div className="field">
          <label htmlFor="cloze-text-input" className="field-label">
            متن دارای جای‌خالی
          </label>
          <textarea
            id="cloze-text-input"
            className="textarea"
            value={sourceText}
            autoFocus
            placeholder="مثلاً: پایتخت ایران [[تهران]] است و در قاره [[آسیا]] قرار دارد."
            onChange={(event) => {
              setSourceText(event.target.value);
              if (submitError) setSubmitError(null);
            }}
          />
          <span className="field-hint">
            هر عبارت داخل <code>[[ ]]</code> به یک کارت مستقل تبدیل می‌شود.
          </span>
          {submitError ? (
            <span className="field-error" role="alert">
              {submitError}
            </span>
          ) : parsedPreview && !parsedPreview.ok ? (
            <span className="field-error">{parsedPreview.error}</span>
          ) : null}
        </div>

        {parsedPreview && parsedPreview.ok ? (
          <div className="preview-list">
            <div className="row-between">
              <strong>پیش‌نمایش کارت‌ها ({parsedPreview.value.length} جای‌خالی)</strong>
              {editDiffSummary ? (
                <span className="field-hint">
                  حفظ: {editDiffSummary.kept} | جدید: {editDiffSummary.added} | حذف:{' '}
                  {editDiffSummary.removed}
                </span>
              ) : null}
            </div>
            {parsedPreview.value.map((blank) => {
              const isExisting = mode === 'edit' && existingKeys.has(blank.blankKey);
              return (
                <div key={blank.blankKey} className="row-between">
                  <span>{blank.question}</span>
                  <span className={`badge ${isExisting ? 'badge-success' : 'badge-primary'}`}>
                    {blank.answer}
                    {mode === 'edit' ? (isExisting ? ' (حفظ وضعیت)' : ' (جدید)') : ''}
                  </span>
                </div>
              );
            })}
          </div>
        ) : null}

        <div className="modal-footer">
          <button type="button" className="btn btn-secondary" onClick={onCancel}>
            انصراف
          </button>
          <button type="submit" className="btn btn-primary">
            {mode === 'create' ? 'ساخت کارت‌ها' : 'ذخیره تغییرات'}
          </button>
        </div>
      </form>
    </div>
  );
}
