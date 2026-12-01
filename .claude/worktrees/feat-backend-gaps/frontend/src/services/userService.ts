/**
 * userService: functions for the /users endpoints of the backend.
 */

import { apiRequest } from './apiClient';
import type { FeedList } from './listService';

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

/** What anyone can see about a user: GET /users/:id never sends the email. */
export type PublicUser = Omit<UserProfile, 'email'>;

/** Public profile of any user by id. */
export async function getUserById(id: string | number): Promise<PublicUser> {
  const data = await apiRequest<{ user: PublicUser }>(`/users/${id}`);
  return data.user;
}

// ---------------------------------------------------------------------------
// Account deletion:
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

// ---------------------------------------------------------------------------
// Profile editing, a user's public lists and my liked lists (added 2026-12-01).
// ---------------------------------------------------------------------------

export interface UpdateMePayload {
  username?: string;
  email?: string;
}

/** PUT /users/me - change my username and/or email. Returns the updated user. */
export async function updateMe(payload: UpdateMePayload, token: string): Promise<UserProfile> {
  const data = await apiRequest<{ user: UserProfile }>('/users/me', { method: 'PUT', body: payload, token });
  return data.user;
}

/** GET /users/:id/lists - a user's PUBLIC lists (same fields as the feed). */
export async function getUserLists(id: string | number): Promise<FeedList[]> {
  const data = await apiRequest<{ lists: FeedList[] }>(`/users/${id}/lists`);
  return data.lists;
}

/** GET /users/me/likes - lists I liked (same fields as the feed). */
export async function getMyLikedLists(token: string): Promise<FeedList[]> {
  const data = await apiRequest<{ lists: FeedList[] }>('/users/me/likes', { token });
  return data.lists;
}
