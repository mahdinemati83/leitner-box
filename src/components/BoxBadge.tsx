import type { BoxNumber } from '../types/models.js';

interface BoxBadgeProps {
  readonly box: BoxNumber;
}

export function BoxBadge({ box }: BoxBadgeProps): React.JSX.Element {
  return <span className={`badge box-badge-${box}`}>جعبه {box}</span>;
}
