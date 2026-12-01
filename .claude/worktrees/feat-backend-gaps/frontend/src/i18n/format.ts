/**
 * Small i18n helpers used by every page.
 */

import { ApiError } from '../services/apiClient';
import { AuthenticationError } from '../services/authService';
import type { AppStrings } from './appStrings';

/** fmt('Hi {name}', { name: 'Dana' }) -> 'Hi Dana'. Unknown {keys} are left as they are. */
export function fmt(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) =>
    key in values ? String(values[key]) : match
  );
}

/**
 * plural(1, '1 item', '{n} items') -> '1 item'; plural(4, ...) -> '4 items'.
 * Hebrew uses a different word for "one" (פריט אחד), so the singular is a full string too.
 */
export function plural(n: number, one: string, many: string): string {
  return n === 1 ? fmt(one, { n }) : fmt(many, { n });
}

/** Date in the interface language, e.g. "Oct 7, 2026" / "7 באוק׳ 2026". Empty for a bad date. */
export function formatDate(value: string | undefined | null, locale: string): string {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString(locale, { year: 'numeric', month: 'short', day: 'numeric' });
}

/** Login/register validation codes (from authService) -> translated text */
const AUTH_CODES: Record<string, keyof AppStrings> = {
  EMPTY_IDENTIFIER: 'errIdentifierRequired',
  EMPTY_PASSWORD: 'errPasswordRequired',
  INVALID_USERNAME_LENGTH: 'errUsernameShort',
  INVALID_EMAIL_FORMAT: 'errEmailInvalid',
  INVALID_PASSWORD_LENGTH: 'errPasswordShort',
  PASSWORD_MISMATCH: 'errPasswordMismatch',
  INVALID_CREDENTIALS: 'errWrongLogin',
  USER_ALREADY_EXISTS: 'errUserExists',
  NETWORK_ERROR: 'errNetwork',
};

/**
 * Turn any thrown error into a message in the current language.
 * - Known situations (offline, not built yet, logged out, not allowed) get translated text.
 * - Other backend messages are English only, so Hebrew users get the translated `fallback`.
 */
export function errorText(err: unknown, t: AppStrings, fallback: string): string {
  if (err instanceof AuthenticationError) {
    const key = AUTH_CODES[err.code];
    if (key) return t[key];
  }
  if (err instanceof ApiError) {
    if (err.status === 0) return t.errNetwork;
    if (err.status === 404 && typeof err.data === 'string') return t.errNotAvailable;
    if (err.status === 401) return t.errSession;
    if (err.status === 403) return t.errForbidden;
  }
  if (err instanceof Error && err.message && t.locale.startsWith('en')) return err.message;
  return fallback;
}
