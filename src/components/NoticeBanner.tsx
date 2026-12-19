type NoticeTone = 'warning' | 'error' | 'success' | 'info';

interface NoticeBannerProps {
  readonly tone: NoticeTone;
  readonly message: string;
  readonly onDismiss?: () => void;
}

export function NoticeBanner({
  tone,
  message,
  onDismiss,
}: NoticeBannerProps): React.JSX.Element {
  return (
    <div className={`notice notice-${tone}`} role={tone === 'error' ? 'alert' : 'status'}>
      <span>{message}</span>
      {onDismiss ? (
        <button type="button" className="btn btn-ghost btn-sm" onClick={onDismiss}>
          بستن
        </button>
      ) : null}
    </div>
  );
}
