import { BOX_NUMBERS } from '../domain/leitner.js';
import type { BoxNumber } from '../types/models.js';

interface BoxProgressStepperProps {
  readonly currentBox: BoxNumber;
}

export function BoxProgressStepper({ currentBox }: BoxProgressStepperProps): React.JSX.Element {
  return (
    <div className="box-stepper" aria-label={`جعبه فعلی: ${currentBox} از ۵`}>
      {BOX_NUMBERS.map((box) => {
        const isCurrent = box === currentBox;
        const isPassed = box < currentBox;
        return (
          <span
            key={box}
            className={`box-step ${isCurrent ? `is-current is-box-${box}` : isPassed ? 'is-passed' : ''}`}
            title={`جعبه ${box}`}
          >
            {box}
          </span>
        );
      })}
    </div>
  );
}
