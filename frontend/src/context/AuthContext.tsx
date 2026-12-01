import React, { createContext, useContext, useState, useEffect } from 'react';
import {
  login as apiLogin,
  register as apiRegister,
  logout as apiLogout,
  type User,
  type AuthSession,
  type LoginCredentials,
  type RegisterPayload,
  authLogger,
} from '../services/authService';
import { getCurrentUser } from '../services/userService';
import { ApiError } from '../services/apiClient';

interface AuthContextType {
  user: User | null;
  session: AuthSession | null;
  token: string | null; // JWT to send to protected endpoints
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (credentials: LoginCredentials) => Promise<AuthSession>;
  register: (payload: RegisterPayload) => Promise<AuthSession>;
  logout: () => void;
  /** Replace the logged-in user's details (after editing the profile) */
  updateUser: (user: User) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const STORAGE_KEY = 'sharelist_auth_session';

/**
 * "Remember me" checked   -> localStorage   (survives closing the browser)
 * "Remember me" unchecked -> sessionStorage (cleared when the tab closes,
 *                                            but survives a page refresh)
 */
function readStoredSession(): AuthSession | null {
  const raw = localStorage.getItem(STORAGE_KEY) ?? sessionStorage.getItem(STORAGE_KEY);
  return raw ? (JSON.parse(raw) as AuthSession) : null;
}

function storeSession(session: AuthSession, remember: boolean) {
  clearStoredSession();
  (remember ? localStorage : sessionStorage).setItem(STORAGE_KEY, JSON.stringify(session));
}

function clearStoredSession() {
  localStorage.removeItem(STORAGE_KEY);
  sessionStorage.removeItem(STORAGE_KEY);
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Restore the stored session on mount, then ask the backend if the token is still valid
  useEffect(() => {
    let cancelled = false;

    const restore = async () => {
      let stored: AuthSession | null = null;
      try {
        stored = readStoredSession();
      } catch (e) {
        authLogger.warn('Failed to parse cached session from storage', { error: String(e) });
        clearStoredSession();
      }

      if (!stored) {
        setIsLoading(false);
        return;
      }

      try {
        // GET /users/me -> 200 if token is valid, 401 if expired/invalid
        const profile = await getCurrentUser(stored.token);
        if (cancelled) return;
        setSession({
          ...stored,
          user: { id: profile.id, username: profile.username, email: profile.email },
        });
        authLogger.debug('Restored and verified authentication session', {
          userId: profile.id,
          username: profile.username,
        });
      } catch (err) {
        if (cancelled) return;
        if (err instanceof ApiError && err.status === 401) {
          authLogger.info('Stored token expired or invalid, signing out');
          clearStoredSession();
        } else {
          // Backend unreachable: keep the session, requests will fail with a clear error
          setSession(stored);
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };

    restore();
    return () => {
      cancelled = true;
    };
  }, []);

  const login = async (credentials: LoginCredentials): Promise<AuthSession> => {
    const activeSession = await apiLogin(credentials);
    setSession(activeSession);
    storeSession(activeSession, credentials.rememberMe ?? false);
    return activeSession;
  };

  const register = async (payload: RegisterPayload): Promise<AuthSession> => {
    const newSession = await apiRegister(payload);
    setSession(newSession);
    storeSession(newSession, true);
    return newSession;
  };

  const logout = () => {
    apiLogout(session?.user.id);
    setSession(null);
    clearStoredSession();
  };

  const updateUser = (user: User) => {
    if (!session) return;
    const next = { ...session, user };
    setSession(next);
    // Keep it in the same storage it was in ("Remember me" -> localStorage)
    storeSession(next, localStorage.getItem(STORAGE_KEY) !== null);
  };

  return (
    <AuthContext.Provider
      value={{
        user: session ? session.user : null,
        session,
        token: session ? session.token : null,
        isAuthenticated: Boolean(session),
        isLoading,
        login,
        register,
        logout,
        updateUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
