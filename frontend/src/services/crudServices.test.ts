import { describe, it, expect, vi, afterEach } from 'vitest';
import { updateList, deleteList, forkList } from './listService';
import { addItem, setItemCompleted, updateItemTitle, deleteItem } from './itemService';
import { getListLikes, toggleLike, getComments, addComment, deleteComment } from './socialService';
import { getMyStats, deleteMyAccount } from './userService';
import { ApiError, describeError } from './apiClient';

/** Replace fetch with a fake that answers `body` with HTTP `status` */
function mockFetch(status: number, body: unknown, asText = false) {
  const fetchMock = vi.fn().mockResolvedValue(
    new Response(asText ? String(body) : JSON.stringify(body), {
      status,
      headers: { 'Content-Type': asText ? 'text/html' : 'application/json' },
    })
  );
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

/** The url, method, parsed body and auth header of the first request */
function firstCall(fetchMock: ReturnType<typeof vi.fn>) {
  const [url, init] = fetchMock.mock.calls[0];
  return {
    url,
    method: init.method,
    body: init.body ? JSON.parse(init.body) : undefined,
    auth: init.headers.Authorization,
  };
}

describe('list owner actions', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('updateList sends PUT /lists/:id with the changes', async () => {
    const f = mockFetch(200, { message: 'List updated successfully' });
    await updateList(5, { title: 'New', is_public: false }, 'tok');
    expect(firstCall(f)).toEqual({ url: '/api/v1/lists/5', method: 'PUT', body: { title: 'New', is_public: false }, auth: 'Bearer tok' });
  });

  it('deleteList sends DELETE /lists/:id', async () => {
    const f = mockFetch(200, { message: 'List deleted successfully' });
    await deleteList(5, 'tok');
    expect(firstCall(f)).toEqual({ url: '/api/v1/lists/5', method: 'DELETE', body: undefined, auth: 'Bearer tok' });
  });

  it('forkList returns the new list id', async () => {
    mockFetch(201, { message: 'List forked successfully', newListId: 16 });
    await expect(forkList(2, 'tok')).resolves.toEqual({ message: 'List forked successfully', newListId: 16 });
  });
});

describe('item actions', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('addItem POSTs the title to /lists/:listId/items', async () => {
    const f = mockFetch(201, { id: 105, list_id: 15, title: 'Passport', is_completed: false });
    const item = await addItem(15, 'Passport', 'tok');
    expect(item.id).toBe(105);
    expect(firstCall(f)).toMatchObject({ url: '/api/v1/lists/15/items', method: 'POST', body: { title: 'Passport' } });
  });

  it('setItemCompleted PATCHes the explicit new value', async () => {
    const f = mockFetch(200, { message: 'Item status updated' });
    await setItemCompleted(7, true, 'tok');
    expect(firstCall(f)).toMatchObject({ url: '/api/v1/items/7/toggle', method: 'PATCH', body: { is_completed: true } });
  });

  it('updateItemTitle and deleteItem hit /items/:id', async () => {
    let f = mockFetch(200, { message: 'Item title updated' });
    await updateItemTitle(7, 'Renamed', 'tok');
    expect(firstCall(f)).toMatchObject({ url: '/api/v1/items/7', method: 'PUT', body: { title: 'Renamed' } });

    vi.unstubAllGlobals();
    f = mockFetch(200, { message: 'Item deleted' });
    await deleteItem(7, 'tok');
    expect(firstCall(f)).toMatchObject({ url: '/api/v1/items/7', method: 'DELETE' });
  });
});

describe('likes and comments', () => {
  afterEach(() => vi.unstubAllGlobals());

  // The backend hides likes/comments of a PRIVATE list unless the owner's token is sent
  it('getListLikes sends the token when logged in, so the owner sees likes on a private list', async () => {
    const f = mockFetch(200, []);
    await getListLikes(3, 'tok');
    expect(firstCall(f)).toMatchObject({ url: '/api/v1/lists/3/likes', method: 'GET', auth: 'Bearer tok' });
  });

  it('getComments sends the token when logged in, so the owner sees comments on a private list', async () => {
    const f = mockFetch(200, []);
    await getComments(3, 'tok');
    expect(firstCall(f)).toMatchObject({ url: '/api/v1/lists/3/comments', method: 'GET', auth: 'Bearer tok' });
  });

  it('guests load likes and comments without an Authorization header', async () => {
    let f = mockFetch(200, []);
    await getListLikes(3, null);
    expect(firstCall(f).auth).toBeUndefined();

    vi.unstubAllGlobals();
    f = mockFetch(200, []);
    await getComments(3);
    expect(firstCall(f).auth).toBeUndefined();
  });

  it('accepts both a bare array and a wrapped object', async () => {
    mockFetch(200, [{ id: 2, username: 'alice', created_at: 'x' }]);
    expect(await getListLikes(1)).toHaveLength(1);

    vi.unstubAllGlobals();
    mockFetch(200, { comments: [{ id: 1, content: 'hi', created_at: 'x', user_id: 2, username: 'alice' }] });
    expect(await getComments(1)).toHaveLength(1);
  });

  it('toggleLike, addComment and deleteComment use the documented routes', async () => {
    let f = mockFetch(200, { liked: true, likes_count: 15 });
    expect(await toggleLike(3, 'tok')).toEqual({ liked: true, likes_count: 15 });
    expect(firstCall(f)).toMatchObject({ url: '/api/v1/lists/3/likes/toggle', method: 'POST' });

    vi.unstubAllGlobals();
    f = mockFetch(201, { id: 9, list_id: 3, user_id: 2, content: 'Nice', created_at: 'x' });
    await addComment(3, 'Nice', 'tok');
    expect(firstCall(f)).toMatchObject({ url: '/api/v1/lists/3/comments', method: 'POST', body: { content: 'Nice' } });

    vi.unstubAllGlobals();
    f = mockFetch(200, { message: 'Comment deleted successfully' });
    await deleteComment(9, 'tok');
    expect(firstCall(f)).toMatchObject({ url: '/api/v1/comments/9', method: 'DELETE' });
  });
});

describe('account deletion', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('getMyStats reads /users/me/stats', async () => {
    const stats = { lists_count: 3, items_count: 12, comments_count: 4, likes_count: 7 };
    const f = mockFetch(200, stats);
    expect(await getMyStats('tok')).toEqual(stats);
    expect(firstCall(f)).toMatchObject({ url: '/api/v1/users/me/stats', method: 'GET', auth: 'Bearer tok' });
  });

  it('deleteMyAccount sends DELETE /users/me with the token', async () => {
    const f = mockFetch(200, { message: 'Account deleted' });
    await deleteMyAccount('tok');
    expect(firstCall(f)).toMatchObject({ url: '/api/v1/users/me', method: 'DELETE', auth: 'Bearer tok' });
  });
});

describe('describeError', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('explains a missing backend route (Express HTML 404)', async () => {
    mockFetch(404, '<pre>Cannot DELETE /api/v1/users/me</pre>', true);
    const err = await deleteMyAccount('tok').catch((e) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(describeError(err)).toBe('This feature is not available on the server yet.');
  });

  it('keeps the backend message for real errors', async () => {
    mockFetch(403, { message: 'Only the owner can delete this list' });
    const err = await deleteList(1, 'tok').catch((e) => e);
    expect(describeError(err)).toBe('Only the owner can delete this list');
  });
});
