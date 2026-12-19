import type { CardOutcome } from '../types/models.js';
import { IconCheck, IconX } from './Icons.js';

interface LeitnerBoxesVisualProps {
  readonly remainingCount: number;
  readonly answeredCount: number;
  readonly totalCount: number;
  readonly lastOutcome: CardOutcome | null;
}

export function LeitnerBoxesVisual({
  remainingCount,
  answeredCount,
  totalCount,
  lastOutcome,
}: LeitnerBoxesVisualProps): React.JSX.Element {
  const queueStackCount = Math.min(4, remainingCount);
  const doneStackCount = Math.min(4, answeredCount);
  const queueFillPercent = totalCount === 0 ? 0 : Math.round((remainingCount / totalCount) * 100);
  const doneFillPercent = totalCount === 0 ? 0 : Math.round((answeredCount / totalCount) * 100);

  const flyKey = lastOutcome ? `${lastOutcome.cardId}-${lastOutcome.answeredAt}` : null;

  return (
    <div className="leitner-desk" aria-label="جعبه کارت‌های آماده مرور و مرور‌شده">
      {/* Right Box (in RTL start): Queue / Remaining cards */}
      <div className="desk-box is-queue" title={`${remainingCount} کارت باقی‌مانده در صف مرور`}>
        <div className="desk-box-cavity">
          {Array.from({ length: queueStackCount }).map((_, idx) => (
            <span
              key={idx}
              className="desk-stack-card"
              style={{
                bottom: `${8 + idx * 5}px`,
                opacity: 0.72 + idx * 0.08,
                transform: `translateY(0) scale(${0.92 + idx * 0.025})`,
              }}
              aria-hidden="true"
            />
          ))}
        </div>
        <div className="desk-box-front">
          <span className="desk-box-title">صف مرور</span>
          <span className="desk-box-count">{remainingCount}</span>
          <span className="desk-box-meter" aria-hidden="true">
            <span className="desk-box-meter-fill" style={{ width: `${queueFillPercent}%` }} />
          </span>
        </div>
      </div>

      {/* Center bridge with flying card animation on answer */}
      <div className="desk-bridge" aria-hidden="true">
        <span className="desk-bridge-line" />
        <span className="desk-bridge-arrow">←</span>
        {lastOutcome && flyKey ? (
          <span
            key={flyKey}
            className={`desk-flying-card ${lastOutcome.isCorrect ? 'is-correct' : 'is-wrong'}`}
          >
            {lastOutcome.isCorrect ? <IconCheck size={14} /> : <IconX size={14} />}
            <span>ج{lastOutcome.newBox}</span>
          </span>
        ) : null}
      </div>

      {/* Left Box (in RTL end): Reviewed cards */}
      <div
        key={`done-${answeredCount}`}
        className={`desk-box is-done ${lastOutcome ? (lastOutcome.isCorrect ? 'just-caught-ok' : 'just-caught-bad') : ''}`}
        title={`${answeredCount} کارت مرور‌شده در این جلسه`}
      >
        <div className="desk-box-cavity">
          {Array.from({ length: doneStackCount }).map((_, idx) => (
            <span
              key={idx}
              className="desk-stack-card is-done-card"
              style={{
                bottom: `${8 + idx * 5}px`,
                opacity: 0.72 + idx * 0.08,
                transform: `translateY(0) scale(${0.92 + idx * 0.025})`,
              }}
              aria-hidden="true"
            />
          ))}
        </div>
        <div className="desk-box-front">
          <span className="desk-box-title">مرور‌شده</span>
          <span className="desk-box-count">{answeredCount}</span>
          <span className="desk-box-meter" aria-hidden="true">
            <span className="desk-box-meter-fill is-done-fill" style={{ width: `${doneFillPercent}%` }} />
          </span>
        </div>
      </div>
    </div>
  );
}
