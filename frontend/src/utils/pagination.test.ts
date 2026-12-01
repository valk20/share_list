import { describe, it, expect } from 'vitest';
import { hasMorePages, appendUnique } from './pagination';

describe('hasMorePages', () => {
  it('a full page means there may be more to load', () => {
    expect(hasMorePages(20, 20)).toBe(true);
  });

  it('a short page means we reached the end', () => {
    expect(hasMorePages(7, 20)).toBe(false);
    expect(hasMorePages(0, 20)).toBe(false);
  });
});

describe('appendUnique', () => {
  it('adds the next page after the current lists', () => {
    expect(appendUnique([{ id: 1 }, { id: 2 }], [{ id: 3 }])).toEqual([{ id: 1 }, { id: 2 }, { id: 3 }]);
  });

  it('skips a list that is already shown (the feed shifted because someone posted a new list)', () => {
    const result = appendUnique([{ id: 5 }, { id: 4 }], [{ id: 4 }, { id: 3 }]);
    expect(result.map((l) => l.id)).toEqual([5, 4, 3]);
  });
});
