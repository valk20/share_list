/**
 * itemService: functions for checklist items (docs/06_API_ROUTES.md section 3).
 * All of these need a token and only work for the list owner.
 */

import { apiRequest } from './apiClient';

export interface CreatedItem {
  id: number;
  list_id: number;
  title: string;
  is_completed: number | boolean;
}

/** POST /lists/:listId/items - add a new item to a list. */
export async function addItem(listId: number | string, title: string, token: string): Promise<CreatedItem> {
  return apiRequest<CreatedItem>(`/lists/${listId}/items`, { method: 'POST', body: { title }, token });
}

/**
 * PATCH /items/:id/toggle - set an item done / not done.
 * We send the new value explicitly, so the result is the same even if the
 * request is accidentally sent twice.
 */
export async function setItemCompleted(itemId: number, isCompleted: boolean, token: string): Promise<{ message: string }> {
  return apiRequest<{ message: string }>(`/items/${itemId}/toggle`, {
    method: 'PATCH',
    body: { is_completed: isCompleted },
    token,
  });
}

/** PUT /items/:id - rename an item. */
export async function updateItemTitle(itemId: number, title: string, token: string): Promise<{ message: string }> {
  return apiRequest<{ message: string }>(`/items/${itemId}`, { method: 'PUT', body: { title }, token });
}

/** DELETE /items/:id - remove an item. */
export async function deleteItem(itemId: number, token: string): Promise<{ message: string }> {
  return apiRequest<{ message: string }>(`/items/${itemId}`, { method: 'DELETE', token });
}
