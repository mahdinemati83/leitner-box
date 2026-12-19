import { useEffect, useState } from 'react';
import { validateDeckName } from '../domain/validation.js';
import type { Deck } from '../types/models.js';

interface DeckFormModalProps {
  readonly mode: 'create' | 'edit';
  readonly existingDecks: readonly Deck[];
  readonly initialDeck?: Deck;
  readonly onSubmit: (validatedName: string) => void;
  readonly onCancel: () => void;
}

export function DeckFormModal({
  mode,
  existingDecks,
  initialDeck,
  onSubmit,
  onCancel,
}: DeckFormModalProps): React.JSX.Element {
  const [name, setName] = useState<string>(initialDeck?.name ?? '');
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
    const validation = validateDeckName(name, existingDecks, initialDeck?.id);
    if (!validation.ok) {
      setError(validation.error);
      return;
    }
    onSubmit(validation.value);
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="deck-form-title"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onCancel();
        }
      }}
    >
      <form className="modal" onSubmit={handleSubmit} noValidate>
        <h2 id="deck-form-title" className="modal-title">
          {mode === 'create' ? 'ساخت مجموعه جدید' : 'ویرایش نام مجموعه'}
        </h2>

        <div className="field">
          <label htmlFor="deck-name-input" className="field-label">
            نام مجموعه
          </label>
          <input
            id="deck-name-input"
            className="input"
            type="text"
            value={name}
            autoFocus
            placeholder="مثلاً: واژگان انگلیسی"
            onChange={(event) => {
              setName(event.target.value);
              if (error) setError(null);
            }}
          />
          {error ? (
            <span className="field-error" role="alert">
              {error}
            </span>
          ) : (
            <span className="field-hint">نام مجموعه نباید خالی یا تکراری باشد.</span>
          )}
        </div>

        <div className="modal-footer">
          <button type="button" className="btn btn-secondary" onClick={onCancel}>
            انصراف
          </button>
          <button type="submit" className="btn btn-primary">
            {mode === 'create' ? 'ایجاد مجموعه' : 'ذخیره تغییرات'}
          </button>
        </div>
      </form>
    </div>
  );
}
