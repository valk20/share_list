/**
 * listService: functions for the /lists endpoints of the backend.
 * The TypeScript interfaces mirror EXACTLY what the backend returns (snake_case
 * column names from MySQL), so the compiler warns us if we use a wrong field.
 */

import { apiRequest } from './apiClient';

/** One card in the public feed: GET /lists */
export interface FeedList {
  id: number;
  title: string;
  category: string | null;
  is_public: number | boolean; // MySQL BOOLEAN comes back as 0 / 1
  created_at: string;
  forked_from_id: number | null;
  owner_id: number;
  owner_username: string;
  likes_count: number;
  comments_count: number;
  items_count: number;
  /** NOT sent by the backend yet (see backend to-do): short text about the list */
  description?: string | null;
}

/** One of my own lists: GET /lists/mylists */
export interface MyList {
  id: number;
  title: string;
  category: string | null;
  is_public: number | boolean;
  forked_from_id: number | null;
  created_at: string;
  items_count: number;
  /** NOT sent by the backend yet (see backend to-do) */
  description?: string | null;
  /** NOT sent by the backend yet: how many items are ticked, for a progress bar */
  completed_count?: number;
}

export interface ListItem {
  id: number;
  title: string;
  is_completed: number | boolean;
  created_at: string;
}

/** A single list with its items: GET /lists/:id */
export interface ListDetail {
  id: number;
  owner_id: number;
  owner_username: string;
  title: string;
  category: string | null;
  is_public: number | boolean;
  forked_from_id: number | null;
  created_at: string;
  items: ListItem[];
  /** NOT sent by the backend yet (see backend to-do) */
  description?: string | null;
}

export interface CreateListPayload {
  title: string;
  /** Ignored by the backend until lists.description exists (see backend to-do) */
  description?: string;
  category: string;
  is_public: boolean;
  items: string[]; // just the item titles
}

export interface CreateListResponse {
  message: string;
  list: { id: number; title: string; category: string; isPublic: boolean; owner_id: number; items: string[] };
}

export interface FeedFilters {
  category?: string;
  search?: string;
  /** Ignored by the backend until it supports ?sort= (see backend to-do); newest is the default */
  sort?: 'newest' | 'popular';
  page?: number;
  limit?: number;
}

/** Public feed. No login needed. Supports ?category, ?search, ?page, ?limit */
export async function getPublicLists(filters: FeedFilters = {}): Promise<FeedList[]> {
  const data = await apiRequest<{ lists: FeedList[] }>('/lists', { query: { ...filters } });
  return data.lists;
}

/** The logged-in user's lists (public + private). Login required. */
export async function getMyLists(token: string): Promise<MyList[]> {
  const data = await apiRequest<{ lists: MyList[] }>('/lists/mylists', { token });
  return data.lists;
}

/**
 * One list with its items. The token is optional: without it you only see public
 * lists, with it you can also see your own private lists.
 */
export async function getListById(id: string | number, token?: string | null): Promise<ListDetail> {
  return apiRequest<ListDetail>(`/lists/${id}`, { token });
}

/** Create a new list. Login required. */
export async function createList(payload: CreateListPayload, token: string): Promise<CreateListResponse> {
  return apiRequest<CreateListResponse>('/lists', { method: 'POST', body: payload, token });
}

// ---------------------------------------------------------------------------
// Owner actions: update / delete / fork (docs/06_API_ROUTES.md sections 2.5-2.7)
// ---------------------------------------------------------------------------

export interface UpdateListPayload {
  title?: string;
  description?: string;
  category?: string;
  is_public?: boolean;
}

/** PUT /lists/:id - change title, category or visibility. Owner only. */
export async function updateList(id: number | string, payload: UpdateListPayload, token: string): Promise<{ message: string }> {
  return apiRequest<{ message: string }>(`/lists/${id}`, { method: 'PUT', body: payload, token });
}

/** DELETE /lists/:id - delete the list (the DB cascades to its items, likes and comments). Owner only. */
export async function deleteList(id: number | string, token: string): Promise<{ message: string }> {
  return apiRequest<{ message: string }>(`/lists/${id}`, { method: 'DELETE', token });
}

export interface ForkListResponse {
  message: string;
  newListId: number;
}

/** POST /lists/:id/fork - copy a public list and its items into my library. */
export async function forkList(id: number | string, token: string): Promise<ForkListResponse> {
  return apiRequest<ForkListResponse>(`/lists/${id}/fork`, { method: 'POST', token });
}
