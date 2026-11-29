/**
 * userService: functions for the /users endpoints of the backend.
 */

import { apiRequest } from './apiClient';

export interface UserProfile {
  id: number;
  username: string;
  email: string;
  created_at: string;
}

/** The currently logged-in user (validates the token). Login required. */
export async function getCurrentUser(token: string): Promise<UserProfile> {
  const data = await apiRequest<{ user: UserProfile }>('/users/me', { token });
  return data.user;
}

/** Public profile of any user by id. */
export async function getUserById(id: string | number): Promise<UserProfile> {
  const data = await apiRequest<{ user: UserProfile }>(`/users/${id}`);
  return data.user;
}

// ---------------------------------------------------------------------------
// Account deletion. NOT in docs/06_API_ROUTES.md yet - proposed contract:
//   GET    /users/me/stats -> { lists_count, items_count, comments_count, likes_count }
//   DELETE /users/me       -> { message }   (DB cascades lists, items, likes, comments)
// ---------------------------------------------------------------------------

/** Everything that will be removed together with the account. */
export interface UserStats {
  lists_count: number;
  items_count: number;
  comments_count: number; // comments this user wrote
  likes_count: number;    // likes this user gave
}

/** GET /users/me/stats */
export async function getMyStats(token: string): Promise<UserStats> {
  const data = await apiRequest<UserStats | { stats: UserStats }>('/users/me/stats', { token });
  return 'stats' in data ? data.stats : data;
}

/** DELETE /users/me - permanently delete the logged-in user's account. */
export async function deleteMyAccount(token: string): Promise<{ message: string }> {
  return apiRequest<{ message: string }>('/users/me', { method: 'DELETE', token });
}
