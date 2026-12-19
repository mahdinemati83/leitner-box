import { BOX_NUMBERS } from '../domain/leitner.js';
import type { BoxNumber, Flashcard } from '../types/models.js';

interface BoxDistributionBarProps {
  readonly cards: readonly Flashcard[];
}

export function BoxDistributionBar({ cards }: BoxDistributionBarProps): React.JSX.Element {
  const counts: Record<BoxNumber, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  for (const card of cards) {
    counts[card.box] += 1;
  }
  const total = cards.length;

  return (
    <div className="box-dist" aria-label="توزیع کارت‌ها در پنج جعبه لایتنر">
      <div className="box-dist-track">
        {total === 0 ? (
          <div className="box-dist-empty" />
        ) : (
          BOX_NUMBERS.map((box) => {
            const count = counts[box];
            if (count === 0) return null;
            const widthPercent = (count / total) * 100;
            return (
              <div
                key={box}
                className={`box-dist-seg is-box-${box}`}
                style={{ width: `${widthPercent}%` }}
                title={`جعبه ${box}: ${count} کارت`}
              />
            );
          })
        )}
      </div>
      <div className="box-dist-legend">
        {BOX_NUMBERS.map((box) => (
          <span key={box} className={`box-dist-chip ${counts[box] > 0 ? 'has-cards' : ''}`}>
            <span className={`box-dot is-box-${box}`} aria-hidden="true" />
            <span>ج{box}: {counts[box]}</span>
          </span>
        ))}
      </div>
    </div>
  );
}
