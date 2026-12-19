import { useRef, useState } from 'react';
import { NoticeBanner } from '../components/NoticeBanner.js';
import { BOX_INTERVAL_UNITS, BOX_NUMBERS } from '../domain/leitner.js';
import type { MergeSummary } from '../storage/jsonTransfer.js';
import { buildExportPayload, serializeExportPayload } from '../storage/jsonTransfer.js';
import type { PersistedState, ScheduleUnit } from '../types/models.js';

interface SettingsPageProps {
  readonly state: PersistedState;
  readonly onChangeScheduleUnit: (unit: ScheduleUnit) => void;
  readonly onImportJsonText: (
    rawJson: string
  ) => { readonly ok: true; readonly summary: MergeSummary } | { readonly ok: false; readonly error: string };
}

export function SettingsPage({
  state,
  onChangeScheduleUnit,
  onImportJsonText,
}: SettingsPageProps): React.JSX.Element {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [importing, setImporting] = useState(false);
  const [feedback, setFeedback] = useState<{
    readonly tone: 'success' | 'error';
    readonly message: string;
  } | null>(null);

  const unitLabel = state.settings.scheduleUnit === 'minutes' ? 'دقیقه' : 'روز';

  const handleExport = (): void => {
    const payload = buildExportPayload(state, Date.now());
    const json = serializeExportPayload(payload);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const dateStamp = new Date().toISOString().slice(0, 10);

    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `leitner-backup-${dateStamp}.json`;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);

    setFeedback({
      tone: 'success',
      message: `فایل پشتیبان با ${state.decks.length} مجموعه و ${state.cards.length} کارت دانلود شد.`,
    });
  };

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>): Promise<void> => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) {
      return;
    }

    setImporting(true);
    setFeedback(null);
    try {
      const text = await file.text();
      const result = onImportJsonText(text);
      if (!result.ok) {
        setFeedback({ tone: 'error', message: result.error });
      } else {
        const s = result.summary;
        setFeedback({
          tone: 'success',
          message: `ادغام بدون تداخل انجام شد: ${s.decksAdded} مجموعه جدید (${s.decksMatched} ادغام‌شده)، ${s.clozeNotesAdded} یادداشت جای‌خالی جدید، ${s.cardsAdded} کارت اضافه‌شده و ${s.cardsSkipped} کارت تکراری ردشده.`,
        });
      }
    } catch {
      setFeedback({
        tone: 'error',
        message: 'خواندن فایل انتخاب‌شده انجام نشد.',
      });
    } finally {
      setImporting(false);
    }
  };

  return (
    <section className="stack">
      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="page-title">تنظیمات</h1>
          <p className="page-subtitle">
            واحد زمان‌بندی مرور جعبه‌ها و پشتیبان‌گیری یا ورود داده‌ها با فرمت JSON.
          </p>
        </div>
      </div>

      {feedback ? (
        <NoticeBanner
          tone={feedback.tone}
          message={feedback.message}
          onDismiss={() => setFeedback(null)}
        />
      ) : null}

      <div className="surface-card stack">
        <div>
          <h2 className="deck-card-title">حالت زمان‌بندی مرور</h2>
          <p className="page-subtitle">
            برای آزمایش سریع جابه‌جایی کارت‌ها بین جعبه‌ها، می‌توانید فاصله‌ها را روی حالت دقیقه‌ای قرار دهید.
          </p>
        </div>

        <div className="segmented" role="radiogroup" aria-label="واحد زمان‌بندی">
          <button
            type="button"
            className={`segmented-btn ${state.settings.scheduleUnit === 'days' ? 'is-selected' : ''}`}
            role="radio"
            aria-checked={state.settings.scheduleUnit === 'days'}
            onClick={() => onChangeScheduleUnit('days')}
          >
            <strong>روزانه (عادی)</strong>
            <span className="field-hint">فاصله‌ها بر حسب روز (۱، ۲، ۴، ۸ و ۱۶ روز)</span>
          </button>

          <button
            type="button"
            className={`segmented-btn ${state.settings.scheduleUnit === 'minutes' ? 'is-selected' : ''}`}
            role="radio"
            aria-checked={state.settings.scheduleUnit === 'minutes'}
            onClick={() => onChangeScheduleUnit('minutes')}
          >
            <strong>دقیقه‌ای (آزمایشی)</strong>
            <span className="field-hint">فاصله‌ها بر حسب دقیقه (۱، ۲، ۴، ۸ و ۱۶ دقیقه)</span>
          </button>
        </div>

        <table className="interval-table">
          <thead>
            <tr>
              <th>شماره جعبه</th>
              <th>فاصله پس از ورود به جعبه</th>
              <th>پاسخ درست</th>
              <th>پاسخ غلط</th>
            </tr>
          </thead>
          <tbody>
            {BOX_NUMBERS.map((box) => (
              <tr key={box}>
                <td>جعبه {box}</td>
                <td>
                  {BOX_INTERVAL_UNITS[box]} {unitLabel}
                </td>
                <td>{box < 5 ? `جعبه ${box + 1}` : 'می‌ماند در جعبه ۵'}</td>
                <td>بازگشت به جعبه ۱</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="surface-card stack">
        <div>
          <h2 className="deck-card-title">خروجی و ورود JSON</h2>
          <p className="page-subtitle">
            هنگام ورود فایل معتبر، داده‌ها بدون تداخل با داده‌های فعلی ادغام (Merge) می‌شوند؛ فایل‌های نامعتبر رد شده و هیچ تغییری در داده‌های فعلی ایجاد نمی‌کنند.
          </p>
        </div>

        <div className="row">
          <button type="button" className="btn btn-primary" onClick={handleExport}>
            دانلود خروجی JSON
          </button>

          <button
            type="button"
            className="btn btn-secondary"
            disabled={importing}
            onClick={() => fileInputRef.current?.click()}
          >
            {importing ? 'در حال بررسی فایل...' : 'ورود فایل JSON (Merge)'}
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            style={{ display: 'none' }}
            onChange={(event) => {
              void handleFileChange(event);
            }}
          />
        </div>

        <p className="field-hint">
          مجموعه‌های همنام به‌هم نگاشت می‌شوند، تداخل شناسه‌ها با تولید شناسه جدید برطرف می‌گردد و کارت‌های تکراری برای حفظ پیشرفت شما رد می‌شوند.
        </p>
      </div>
    </section>
  );
}
