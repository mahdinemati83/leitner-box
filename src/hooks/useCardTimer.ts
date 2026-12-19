import { useEffect, useRef, useState } from 'react';
import { TIMED_MODE_DURATION_SECONDS } from '../domain/study.js';

export interface UseCardTimerOptions {
  readonly enabled: boolean;
  readonly cardToken: string | null;
  readonly durationSeconds?: number;
  readonly onExpire: (expiredToken: string) => void;
}

export interface UseCardTimerResult {
  readonly remainingMs: number;
  readonly remainingSeconds: number;
  readonly progressRatio: number;
}

export function useCardTimer({
  enabled,
  cardToken,
  durationSeconds = TIMED_MODE_DURATION_SECONDS,
  onExpire,
}: UseCardTimerOptions): UseCardTimerResult {
  const totalMs = durationSeconds * 1000;
  const [remainingMs, setRemainingMs] = useState<number>(totalMs);

  const onExpireRef = useRef(onExpire);
  const expiredTokenRef = useRef<string | null>(null);

  useEffect(() => {
    onExpireRef.current = onExpire;
  }, [onExpire]);

  useEffect(() => {
    if (!enabled || !cardToken) {
      setRemainingMs(totalMs);
      expiredTokenRef.current = null;
      return;
    }

    const deadline = Date.now() + totalMs;
    expiredTokenRef.current = null;
    setRemainingMs(totalMs);

    const syncTimer = (): void => {
      const nextRemaining = Math.max(0, deadline - Date.now());
      setRemainingMs(nextRemaining);
      if (nextRemaining === 0 && expiredTokenRef.current !== cardToken) {
        expiredTokenRef.current = cardToken;
        onExpireRef.current(cardToken);
      }
    };

    const intervalId = window.setInterval(syncTimer, 100);
    const handleVisibilityChange = (): void => {
      if (document.visibilityState === 'visible') {
        syncTimer();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [enabled, cardToken, totalMs]);

  const remainingSeconds = Math.ceil(remainingMs / 1000);
  const progressRatio = totalMs === 0 ? 0 : Math.min(1, Math.max(0, remainingMs / totalMs));

  return {
    remainingMs,
    remainingSeconds,
    progressRatio,
  };
}
