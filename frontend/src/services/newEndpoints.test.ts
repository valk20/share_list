import { describe, it, expect, vi, afterEach } from 'vitest';
import { getPublicLists, createList, updateList } from './listService';
import { updateMe, getUserLists, getMyLikedLists } from './userService';

function mockFetch(status: number, body: unknown) {
  const fetchMock = vi.fn().mockResolvedValue(
    new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
  );
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

function firstCall(fetchMock: ReturnType<typeof vi.fn>) {
  const [url, init] = fetchMock.mock.calls[0];
  return { url, method: init.method, body: init.body ? JSON.parse(init.body) : undefined, auth: init.headers.Authorization };
}

describe('feed sorting (backend: GET /lists?sort=)', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('sends sort=popular', async () => {
    const f = mockFetch(200, { lists: [] });
    await getPublicLists({ sort: 'popular', page: 1, limit: 12 });
    expect(firstCall(f).url).toBe('/api/v1/lists?sort=popular&page=1&limit=12');
  });
});

describe('list description (backend: lists.description)', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('createList sends the description', async () => {
    const f = mockFetch(201, { message: 'ok', list: { id: 9 } });
    await createList({ title: 'T', description: 'Why this list', category: 'tech', is_public: true, items: [] }, 'tok');
    expect(firstCall(f).body.description).toBe('Why this list');
  });

  it('updateList sends the description', async () => {
    const f = mockFetch(200, { message: 'ok' });
    await updateList(9, { description: 'New text' }, 'tok');
    expect(firstCall(f).body).toEqual({ description: 'New text' });
  });
});

describe('new user endpoints', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('updateMe sends PUT /users/me and returns the updated user', async () => {
    const user = { id: 1, username: 'dana', email: 'dana@example.com', created_at: 'x' };
    const f = mockFetch(200, { message: 'Profile updated', user });
    expect(await updateMe({ username: 'dana' }, 'tok')).toEqual(user);
    expect(firstCall(f)).toEqual({ url: '/api/v1/users/me', method: 'PUT', body: { username: 'dana' }, auth: 'Bearer tok' });
  });

  it('getUserLists reads GET /users/:id/lists', async () => {
    const f = mockFetch(200, { lists: [{ id: 3 }] });
    expect(await getUserLists(7)).toEqual([{ id: 3 }]);
    expect(firstCall(f).url).toBe('/api/v1/users/7/lists');
  });

  it('getMyLikedLists reads GET /users/me/likes with the token', async () => {
    const f = mockFetch(200, { lists: [{ id: 4 }] });
    expect(await getMyLikedLists('tok')).toEqual([{ id: 4 }]);
    expect(firstCall(f)).toMatchObject({ url: '/api/v1/users/me/likes', auth: 'Bearer tok' });
  });
});
