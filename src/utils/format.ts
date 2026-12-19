const dateTimeFormatter = new Intl.DateTimeFormat('fa-IR', {
  dateStyle: 'medium',
  timeStyle: 'short',
});

export function formatDateTime(timestamp: number): string {
  return dateTimeFormatter.format(new Date(timestamp));
}

export function formatDuration(durationMs: number): string {
  const totalSeconds = Math.max(0, Math.round(durationMs / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  if (hours > 0) {
    return `${hours} ساعت و ${minutes} دقیقه و ${seconds} ثانیه`;
  }
  if (minutes > 0) {
    return `${minutes} دقیقه و ${seconds} ثانیه`;
  }
  return `${seconds} ثانیه`;
}

export function formatRelativeTimeFromNow(targetTimestamp: number, now: number): string {
  const diffMs = targetTimestamp - now;
  if (diffMs <= 0) {
    return 'آماده مرور';
  }
  const diffMinutes = Math.ceil(diffMs / (60 * 1000));
  if (diffMinutes < 60) {
    return `${diffMinutes} دقیقه دیگر`;
  }
  const diffHours = Math.ceil(diffMs / (60 * 60 * 1000));
  if (diffHours < 24) {
    return `${diffHours} ساعت دیگر`;
  }
  const diffDays = Math.ceil(diffMs / (24 * 60 * 60 * 1000));
  return `${diffDays} روز دیگر`;
}
