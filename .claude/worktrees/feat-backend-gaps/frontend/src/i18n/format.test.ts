import { describe, it, expect } from 'vitest';
import { fmt, plural, formatDate, errorText } from './format';
import { appStrings } from './appStrings';
import { ApiError } from '../services/apiClient';
import { AuthenticationError } from '../services/authService';
import { categoryLabel } from '../constants/categories';

const en = appStrings.en;
const he = appStrings.he;

describe('fmt', () => {
  it('fills {placeholders} with values', () => {
    expect(fmt('Hi {name}, you have {n} lists', { name: 'Dana', n: 3 })).toBe('Hi Dana, you have 3 lists');
  });

  it('leaves unknown placeholders untouched', () => {
    expect(fmt('Hi {name}', {})).toBe('Hi {name}');
  });
});

describe('plural', () => {
  it('uses the singular form for exactly one', () => {
    expect(plural(1, en.itemOne, en.itemMany)).toBe('1 item');
    expect(plural(1, he.itemOne, he.itemMany)).toBe('פריט אחד');
  });

  it('uses the plural form otherwise', () => {
    expect(plural(4, en.itemOne, en.itemMany)).toBe('4 items');
    expect(plural(0, he.itemOne, he.itemMany)).toBe('0 פריטים');
  });
});

describe('formatDate', () => {
  it('formats a date in the language of the interface', () => {
    const iso = '2026-10-07T09:00:00Z';
    expect(formatDate(iso, en.locale)).toMatch(/2026/);
    expect(formatDate(iso, he.locale)).toMatch(/2026/);
    expect(formatDate(iso, he.locale)).not.toBe(formatDate(iso, en.locale));
  });

  it('returns an empty string for a missing or bad date', () => {
    expect(formatDate(undefined, en.locale)).toBe('');
    expect(formatDate('not a date', en.locale)).toBe('');
  });
});

describe('errorText', () => {
  it('explains a backend that cannot be reached, in Hebrew too', () => {
    expect(errorText(new ApiError('x', 0), he, 'fallback')).toBe(he.errNetwork);
  });

  it('explains a route the backend does not have yet (Express HTML 404)', () => {
    expect(errorText(new ApiError('x', 404, '<pre>Cannot GET</pre>'), he, 'fallback')).toBe(he.errNotAvailable);
  });

  it('maps permission and session errors to translated text', () => {
    expect(errorText(new ApiError('Invalid or expired token', 401), he, 'f')).toBe(he.errSession);
    expect(errorText(new ApiError('You can only edit your own lists', 403), he, 'f')).toBe(he.errForbidden);
  });

  it('keeps the backend message in English, uses the translated fallback in Hebrew', () => {
    const err = new ApiError('Title is required', 400, { message: 'Title is required' });
    expect(errorText(err, en, 'fallback')).toBe('Title is required');
    expect(errorText(err, he, 'נפילה')).toBe('נפילה');
  });

  it('translates login validation errors by their code', () => {
    const err = new AuthenticationError('Username must be at least 3 characters long', 'INVALID_USERNAME_LENGTH', 400);
    expect(errorText(err, he, 'f')).toBe(he.errUsernameShort);
    const dup = new AuthenticationError('Username or email already exists', 'USER_ALREADY_EXISTS', 409);
    expect(errorText(dup, he, 'f')).toBe(he.errUserExists);
  });
});

describe('categoryLabel', () => {
  it('translates categories', () => {
    expect(categoryLabel('travel', 'en')).toBe('Travel');
    expect(categoryLabel('travel', 'he')).toBe('טיולים');
  });

  it('shows an unknown category as-is and a missing one as General', () => {
    expect(categoryLabel('gardening', 'en')).toBe('Gardening');
    expect(categoryLabel(null, 'he')).toBe('כללי');
  });
});
