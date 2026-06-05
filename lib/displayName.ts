const PLACEHOLDER_NAMES = new Set(['user', '使用者']);

/** Resolve the best public display name (auth metadata → DB → email local). */
export function resolveDisplayName(input: {
  dbName?: string | null;
  authName?: string | null;
  email?: string | null;
}): string {
  const auth = input.authName?.trim();
  if (auth && !isPlaceholderName(auth)) return auth;

  const db = input.dbName?.trim();
  if (db && !isPlaceholderName(db)) return db;

  const local = input.email?.split('@')[0]?.trim();
  if (local && !isPlaceholderName(local)) return local;

  if (auth) return auth;
  if (db) return db;
  if (local) return local;
  return 'User';
}

export function isPlaceholderName(name: string | null | undefined): boolean {
  const trimmed = name?.trim();
  if (!trimmed) return true;
  return PLACEHOLDER_NAMES.has(trimmed.toLowerCase());
}

export function shouldSyncDbName(dbName: string | null | undefined): boolean {
  return isPlaceholderName(dbName);
}
