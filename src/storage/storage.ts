import type { PersistedState } from '../types/models.js';
import { createEmptyState, parseStoredStateJson, type RecoverStateResult } from './schema.js';

export const STORAGE_KEY = 'leitner-box:v1';

export function loadPersistedState(): RecoverStateResult {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return parseStoredStateJson(raw);
  } catch {
    return {
      state: createEmptyState(),
      warning: 'دسترسی به حافظه مرورگر (LocalStorage) امکان‌پذیر نیست.',
    };
  }
}

export function savePersistedState(state: PersistedState): string | null {
  try {
    const serialized = JSON.stringify(state);
    window.localStorage.setItem(STORAGE_KEY, serialized);
    return null;
  } catch {
    return 'ذخیره اطلاعات در LocalStorage انجام نشد (ممکن است فضای مرورگر پر یا مسدود باشد).';
  }
}
