/**
 * Authentication Service: talks to the backend /auth endpoints.
 * Illustrates defensive logging: sanitizing data before logging and relying
 * on the logger's automatic masking engine as defense-in-depth.
 */

import { createLogger } from '../utils/logger';
import { apiRequest, ApiError } from './apiClient';

// Create a contextual logger dedicated to authentication events
export const authLogger = createLogger('AuthService');

/** Shape of the user object the backend returns from /auth/login and /auth/register */
export interface User {
  id: number;
  username: string;
  email: string;
}

export interface LoginCredentials {
  identifier: string; // username or email
  password: string;   // SENSITIVE: MUST NEVER BE LOGGED IN PLAIN TEXT
  rememberMe?: boolean;
}

export interface RegisterPayload {
  username: string;
  email: string;
  password: string;   // SENSITIVE: MUST NEVER BE LOGGED IN PLAIN TEXT
  confirmPassword?: string;
}

export interface AuthSession {
  user: User;
  token: string;
  expiresIn: string;
}

/** What the backend sends back on a successful login/register */
interface AuthResponse {
  message: string;
  user: User;
  token: string;
}

export class AuthenticationError extends Error {
  public code: string;
  public status: number;

  constructor(message: string, code: string, status: number = 401) {
    super(message);
    this.name = 'AuthenticationError';
    this.code = code;
    this.status = status;
  }
}

/** Turn an HTTP status from the backend into a stable error code for the UI/logs. */
function codeForStatus(status: number, fallback: string): string {
  switch (status) {
    case 0:
      return 'NETWORK_ERROR';
    case 400:
      return 'VALIDATION_ERROR';
    case 401:
      return 'INVALID_CREDENTIALS';
    case 409:
      return 'USER_ALREADY_EXISTS';
    default:
      return fallback;
  }
}

/** Convert anything thrown during a request into an AuthenticationError. */
function toAuthError(err: unknown, fallbackCode: string): AuthenticationError {
  if (err instanceof AuthenticationError) return err;
  if (err instanceof ApiError) {
    return new AuthenticationError(err.message, codeForStatus(err.status, fallbackCode), err.status || 503);
  }
  return new AuthenticationError(
    err instanceof Error ? err.message : 'Unknown authentication error',
    fallbackCode,
    500
  );
}

/**
 * Perform login: POST /auth/login
 */
export async function login(credentials: LoginCredentials): Promise<AuthSession> {
  const startTime = performance.now();
  const requestId = `req_log_${Math.random().toString(36).substring(2, 9)}`;

  // 1. EVENT: LOGIN ATTEMPT / INITIATED
  // BEST PRACTICE: Explicitly omit the password when passing metadata to the logger.
  authLogger.info('User login initiated', {
    requestId,
    identifier: credentials.identifier,
    rememberMe: credentials.rememberMe ?? false,
    clientTimestamp: new Date().toISOString(),
  });

  try {
    const identifier = credentials.identifier.trim();

    // Client-side validation: fail fast without a network round-trip
    if (!identifier) {
      throw new AuthenticationError('Identifier cannot be empty', 'EMPTY_IDENTIFIER', 400);
    }
    if (!credentials.password) {
      throw new AuthenticationError('Password is required', 'EMPTY_PASSWORD', 400);
    }

    // The backend accepts either "email" or "username". An "@" means it is an email.
    const isEmail = identifier.includes('@');
    const body = {
      ...(isEmail ? { email: identifier.toLowerCase() } : { username: identifier }),
      // NOTE: the backend field is called "passwordHash" but it expects the plain password
      passwordHash: credentials.password,
    };

    const data = await apiRequest<AuthResponse>('/auth/login', { method: 'POST', body });

    const session: AuthSession = { user: data.user, token: data.token, expiresIn: '7d' };

    // 2. EVENT: LOGIN SUCCESS
    authLogger.info('User login succeeded', {
      requestId,
      userId: session.user.id,
      username: session.user.username,
      durationMs: `${Math.round(performance.now() - startTime)}ms`,
    });

    return session;
  } catch (err: unknown) {
    const error = toAuthError(err, 'AUTH_UNEXPECTED_ERROR');

    // 3. EVENT: LOGIN ERROR (Sanitized, password never logged)
    authLogger.error('User login failed', {
      requestId,
      identifier: credentials.identifier,
      errorCode: error.code,
      statusCode: error.status,
      errorMessage: error.message,
      durationMs: `${Math.round(performance.now() - startTime)}ms`,
    });

    throw error;
  }
}

/**
 * Perform sign up / registration: POST /auth/register
 */
export async function register(payload: RegisterPayload): Promise<AuthSession> {
  const startTime = performance.now();
  const requestId = `req_reg_${Math.random().toString(36).substring(2, 9)}`;

  // 1. EVENT: SIGN UP ATTEMPT / INITIATED
  // BEST PRACTICE: Pass safe metadata (username, email, requestId); NEVER pass raw password
  authLogger.info('User registration initiated', {
    requestId,
    username: payload.username,
    email: payload.email,
    clientTimestamp: new Date().toISOString(),
  });

  try {
    const cleanUsername = payload.username.trim();
    const cleanEmail = payload.email.trim().toLowerCase();

    // Client-side validation (the backend only checks that the fields exist)
    if (!cleanUsername || cleanUsername.length < 3) {
      throw new AuthenticationError(
        'Username must be at least 3 characters long',
        'INVALID_USERNAME_LENGTH',
        400
      );
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!cleanEmail || !emailRegex.test(cleanEmail)) {
      throw new AuthenticationError('Please enter a valid email address', 'INVALID_EMAIL_FORMAT', 400);
    }

    if (payload.password.length < 6) {
      throw new AuthenticationError(
        'Password must be at least 6 characters long',
        'INVALID_PASSWORD_LENGTH',
        400
      );
    }

    if (payload.confirmPassword !== undefined && payload.password !== payload.confirmPassword) {
      throw new AuthenticationError('Passwords do not match', 'PASSWORD_MISMATCH', 400);
    }

    const data = await apiRequest<AuthResponse>('/auth/register', {
      method: 'POST',
      body: { username: cleanUsername, email: cleanEmail, passwordHash: payload.password },
    });

    const session: AuthSession = { user: data.user, token: data.token, expiresIn: '7d' };

    // 2. EVENT: SIGN UP SUCCESS
    authLogger.info('User registration succeeded', {
      requestId,
      userId: session.user.id,
      username: session.user.username,
      email: session.user.email,
      durationMs: `${Math.round(performance.now() - startTime)}ms`,
    });

    return session;
  } catch (err: unknown) {
    const error = toAuthError(err, 'REGISTRATION_UNEXPECTED_ERROR');

    // 3. EVENT: SIGN UP ERROR (Sanitized, password never logged)
    authLogger.error('User registration failed', {
      requestId,
      username: payload.username,
      email: payload.email,
      errorCode: error.code,
      statusCode: error.status,
      errorMessage: error.message,
      durationMs: `${Math.round(performance.now() - startTime)}ms`,
    });

    throw error;
  }
}

/**
 * Logout. JWTs are stateless, so the backend has no logout endpoint:
 * "logging out" just means the frontend forgets the token.
 */
export function logout(userId?: number): void {
  authLogger.info('User logged out', {
    userId: userId ?? 'unknown',
    timestamp: new Date().toISOString(),
  });
}
