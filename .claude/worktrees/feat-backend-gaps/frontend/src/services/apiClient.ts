/**
 * apiClient: the ONE place where the frontend talks to the backend over HTTP.
 *
 * Every other service (authService, listService, userService) calls `apiRequest`
 * instead of using `fetch` directly. That way the base URL, JSON handling,
 * the "Authorization: Bearer <token>" header and error handling live in one spot.
 */

import { createLogger } from '../utils/logger';

const apiLogger = createLogger('ApiClient');

/**
 * Base URL of the backend API.
 * - Default "/api/v1" is a RELATIVE url: the browser sends it to the same host that
 *   served the page. In dev, Vite's proxy forwards it to the backend (vite.config.ts);
 *   in Docker, nginx forwards it to the api container (docker/nginx.conf).
 * - Set VITE_API_URL (e.g. "http://localhost:3000/api/v1") to call the backend directly.
 */
export const API_BASE_URL: string = import.meta.env?.VITE_API_URL || '/api/v1';

/** Error thrown for any non-2xx response, carrying the HTTP status code. */
export class ApiError extends Error {
  public status: number;
  public data: unknown;

  constructor(message: string, status: number, data?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
  }
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;                                         // will be sent as JSON
  token?: string | null;                                  // JWT -> Authorization header
  query?: Record<string, string | number | undefined | null>; // ?key=value
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, token, query } = options;

  // Build "?category=travel&search=trip", skipping empty values
  const params = new URLSearchParams();
  Object.entries(query ?? {}).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') params.append(key, String(value));
  });
  const qs = params.toString();
  const url = `${API_BASE_URL}${path}${qs ? `?${qs}` : ''}`;

  const headers: Record<string, string> = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;

  apiLogger.debug('HTTP request', { method, url });

  let response: Response;
  try {
    response = await fetch(url, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch (networkError) {
    // fetch only throws when the server can't be reached at all (backend down, wrong URL, CORS)
    apiLogger.error('Network error, backend unreachable', { method, url, error: String(networkError) });
    throw new ApiError('Cannot reach the server. Is the backend running?', 0);
  }

  // Some responses may have no body, so parse JSON defensively
  const text = await response.text();
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = text;
    }
  }

  if (!response.ok) {
    // The backend sends errors as { message: "..." }
    const backendMessage = (data as { message?: unknown } | null)?.message;
    const message =
      typeof backendMessage === 'string' ? backendMessage : `Request failed with status ${response.status}`;
    apiLogger.warn('HTTP error response', { method, url, status: response.status, message });
    throw new ApiError(message, response.status, data);
  }

  apiLogger.debug('HTTP response', { method, url, status: response.status });
  return data as T;
}

/**
 * Turn any thrown error into a message for the UI.
 * Express answers an unknown route with 404 + an HTML page ("Cannot POST /api/v1/...").
 * That means the endpoint is not built on the backend yet, so say that clearly.
 */
export function describeError(err: unknown, fallback = 'Something went wrong.'): string {
  if (err instanceof ApiError && err.status === 404 && typeof err.data === 'string') {
    return 'This feature is not available on the server yet.';
  }
  return err instanceof Error ? err.message : fallback;
}
