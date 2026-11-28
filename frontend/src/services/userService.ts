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
