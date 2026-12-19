let fallbackCounter = 0;

export function createId(prefix: string): string {
  if (typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.randomUUID === 'function') {
    return `${prefix}_${globalThis.crypto.randomUUID()}`;
  }
  fallbackCounter += 1;
  return `${prefix}_${Date.now().toString(36)}_${fallbackCounter.toString(36)}`;
}

export function createUniqueId(prefix: string, existingIds: ReadonlySet<string>): string {
  let candidate = createId(prefix);
  while (existingIds.has(candidate)) {
    candidate = createId(prefix);
  }
  return candidate;
}
