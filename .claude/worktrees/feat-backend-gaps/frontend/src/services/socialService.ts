/**
 * socialService: likes and comments (docs/06_API_ROUTES.md sections 4 and 5).
 */

import { apiRequest } from './apiClient';

/** Someone who liked a list. "id" is the USER id. */
export interface ListLike {
  id: number;
  username: string;
  created_at: string;
}

export interface ListComment {
  id: number;
  content: string;
  created_at: string;
  user_id: number;
  username: string;
}

export interface ToggleLikeResponse {
  liked: boolean;
  likes_count: number;
}

/**
 * The docs say these endpoints return a bare array ( [...] ), while the existing
 * endpoints wrap it ( { lists: [...] } ). Accept both, so the frontend keeps
 * working whichever way the backend ends up being written.
 */
function unwrapArray<T>(data: unknown, key: string): T[] {
  if (Array.isArray(data)) return data as T[];
  const wrapped = (data as Record<string, unknown> | null)?.[key];
  return Array.isArray(wrapped) ? (wrapped as T[]) : [];
}

// ---- Likes ----------------------------------------------------------------

/**
 * GET /lists/:listId/likes - users who liked the list.
 * The token is optional: the backend only shows likes of a PRIVATE list to its owner.
 */
export async function getListLikes(listId: number | string, token?: string | null): Promise<ListLike[]> {
  const data = await apiRequest<unknown>(`/lists/${listId}/likes`, { token });
  return unwrapArray<ListLike>(data, 'likes');
}

/** POST /lists/:listId/likes/toggle - like if not liked yet, unlike otherwise. */
export async function toggleLike(listId: number | string, token: string): Promise<ToggleLikeResponse> {
  return apiRequest<ToggleLikeResponse>(`/lists/${listId}/likes/toggle`, { method: 'POST', token });
}

// ---- Comments -------------------------------------------------------------

/**
 * GET /lists/:listId/comments
 * The token is optional: the backend only shows comments of a PRIVATE list to its owner.
 */
export async function getComments(listId: number | string, token?: string | null): Promise<ListComment[]> {
  const data = await apiRequest<unknown>(`/lists/${listId}/comments`, { token });
  return unwrapArray<ListComment>(data, 'comments');
}

/** POST /lists/:listId/comments */
export async function addComment(listId: number | string, content: string, token: string): Promise<ListComment> {
  return apiRequest<ListComment>(`/lists/${listId}/comments`, { method: 'POST', body: { content }, token });
}

/** DELETE /comments/:id - comment author or list owner only. */
export async function deleteComment(commentId: number, token: string): Promise<{ message: string }> {
  return apiRequest<{ message: string }>(`/comments/${commentId}`, { method: 'DELETE', token });
}
