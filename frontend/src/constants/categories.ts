/**
 * List categories. These must match the values stored in the database
 * (lists.category column, see db/seed.sql), which are lowercase.
 */
export const LIST_CATEGORIES = ['travel', 'books', 'movies', 'tech', 'fitness', 'shopping', 'productivity'] as const;

/** "travel" -> "Travel" for display */
export const categoryLabel = (category: string | null | undefined): string =>
  category ? category.charAt(0).toUpperCase() + category.slice(1) : 'General';
