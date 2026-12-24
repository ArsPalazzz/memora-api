export const CARD_SEARCH_MIN_LENGTH = 2;
export const CARD_SEARCH_MAX_LENGTH = 80;
export const CARD_SEARCH_RESULT_LIMIT = 40;

export function normalizeCardSearchQuery(raw: string): string {
  return raw.trim().toLowerCase().replace(/\s+/g, ' ');
}

export function escapeCardSearchLike(query: string): string {
  return query.replace(/[\\%_]/g, '\\$&');
}

export function isValidCardSearchQuery(query: string): boolean {
  return query.length >= CARD_SEARCH_MIN_LENGTH && query.length <= CARD_SEARCH_MAX_LENGTH;
}
