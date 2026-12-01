/**
 * List categories. These must match the values stored in the database
 * (lists.category column, see db/seed.sql), which are lowercase.
 */
export const LIST_CATEGORIES = ['travel', 'books', 'movies', 'tech', 'fitness', 'shopping', 'productivity'] as const;

/** Colour dot per category, shared by the sidebar and the feed rows */
export const CATEGORY_COLORS: Record<string, string> = {
  travel: '#0ea5e9',
  books: '#b45309',
  movies: '#db2777',
  tech: '#6366f1',
  fitness: '#16a34a',
  shopping: '#ea580c',
  productivity: '#7c3aed',
};

const LABELS: Record<'en' | 'he', Record<string, string>> = {
  en: {
    travel: 'Travel',
    books: 'Books',
    movies: 'Movies',
    tech: 'Tech',
    fitness: 'Fitness',
    shopping: 'Shopping',
    productivity: 'Productivity',
    general: 'General',
  },
  he: {
    travel: 'טיולים',
    books: 'ספרים',
    movies: 'סרטים',
    tech: 'טכנולוגיה',
    fitness: 'כושר',
    shopping: 'קניות',
    productivity: 'פרודוקטיביות',
    general: 'כללי',
  },
};

/** "travel" -> "Travel" / "טיולים". Unknown categories are shown capitalized; none -> General. */
export function categoryLabel(category: string | null | undefined, language: 'en' | 'he' = 'en'): string {
  if (!category) return LABELS[language].general;
  return LABELS[language][category] ?? category.charAt(0).toUpperCase() + category.slice(1);
}
