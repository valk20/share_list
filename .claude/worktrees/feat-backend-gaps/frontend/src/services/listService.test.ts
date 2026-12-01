import { describe, it, expect, vi, afterEach } from 'vitest';
import { getPublicLists, getMyLists, createList } from './listService';
import { ApiError } from './apiClient';

function mockFetchResponse(status: number, body: unknown) {
  const fetchMock = vi.fn().mockResolvedValue(
    new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
  );
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

describe('listService', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('getPublicLists sends filters as query params and returns the lists array', async () => {
    const fetchMock = mockFetchResponse(200, { lists: [{ id: 1, title: 'Trip' }] });

    const lists = await getPublicLists({ category: 'travel', search: 'road trip' });

    expect(lists).toEqual([{ id: 1, title: 'Trip' }]);
    expect(fetchMock.mock.calls[0][0]).toBe('/api/v1/lists?category=travel&search=road+trip');
    // public endpoint: no Authorization header
    expect(fetchMock.mock.calls[0][1].headers.Authorization).toBeUndefined();
  });

  it('getMyLists sends the JWT as a Bearer token', async () => {
    const fetchMock = mockFetchResponse(200, { lists: [] });

    await getMyLists('my.jwt.token');

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('/api/v1/lists/mylists');
    expect(init.headers.Authorization).toBe('Bearer my.jwt.token');
  });

  it('createList POSTs JSON with the token', async () => {
    const fetchMock = mockFetchResponse(201, { message: 'List created successfully', list: { id: 42 } });

    const result = await createList({ title: 'New', category: 'tech', is_public: true, items: ['a', 'b'] }, 'tok');

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('/api/v1/lists');
    expect(init.method).toBe('POST');
    expect(init.headers['Content-Type']).toBe('application/json');
    expect(JSON.parse(init.body)).toEqual({ title: 'New', category: 'tech', is_public: true, items: ['a', 'b'] });
    expect(result.list.id).toBe(42);
  });

  it('throws ApiError with the backend message and status on failure', async () => {
    mockFetchResponse(401, { message: 'Authorization token required' });

    const promise = getMyLists('bad');
    await expect(promise).rejects.toBeInstanceOf(ApiError);
    await expect(promise).rejects.toMatchObject({ status: 401, message: 'Authorization token required' });
  });
});
