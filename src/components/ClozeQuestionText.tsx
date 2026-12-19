import { CLOZE_PLACEHOLDER } from '../domain/cloze.js';

interface ClozeQuestionTextProps {
  readonly text: string;
  readonly isCloze: boolean;
}

export function ClozeQuestionText({ text, isCloze }: ClozeQuestionTextProps): React.JSX.Element {
  if (!isCloze || !text.includes(CLOZE_PLACEHOLDER)) {
    return <>{text}</>;
  }

  const parts = text.split(CLOZE_PLACEHOLDER);
  return (
    <>
      {parts.map((part, index) => (
        <span key={index}>
          {part}
          {index < parts.length - 1 ? (
            <span className="cloze-blank-pill" aria-label="جای خالی">
              •••
            </span>
          ) : null}
        </span>
      ))}
    </>
  );
}
