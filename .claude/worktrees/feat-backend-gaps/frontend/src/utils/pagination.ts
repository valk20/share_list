/**
 * Helpers for "Load more" paging (GET /lists?page=N&limit=M).
 */

/** The backend returns at most `pageSize` lists. A full page means there may be more. */
export function hasMorePages(receivedCount: number, pageSize: number): boolean {
  return receivedCount >= pageSize;
}

/**
 * Add the next page to the lists already shown, skipping any id we already have.
 * Pages are counted from the newest list, so if someone posts a list while you
 * browse, every list moves down one place and the next page repeats one.
 */
export function appendUnique<T extends { id: number }>(current: T[], next: T[]): T[] {
  const seen = new Set(current.map((item) => item.id));
  return [...current, ...next.filter((item) => !seen.has(item.id))];
}
