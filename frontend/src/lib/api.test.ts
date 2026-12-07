import { afterEach, describe, expect, it, vi } from 'vitest';
import { API_BASE_URL, ApiError, apiRequest } from './api';

const identity = {};

function mockFetch(response: Response | Error) {
  const fn = vi.fn(async () => {
    if (response instanceof Error) throw response;
    return response;
  });
  vi.stubGlobal('fetch', fn);
  return fn;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('apiRequest', () => {
  it('sends the session cookie and a JSON body, without identity headers', async () => {
    const fetchMock = mockFetch(new Response(JSON.stringify({ id: 'x' }), { status: 201 }));

    const result = await apiRequest<{ id: string }>(identity, '/ledgers', {
      method: 'POST',
      body: { amount: 10 },
      query: { page: 2, skip: undefined },
    });

    expect(result).toEqual({ id: 'x' });
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(`${API_BASE_URL}/ledgers?page=2`);
    expect(init.method).toBe('POST');
    expect(init.body).toBe('{"amount":10}');
    expect(init.credentials).toBe('include');
    expect(init.headers).toEqual({ Accept: 'application/json', 'Content-Type': 'application/json' });
  });

  it('asks for the staff view only when acting as staff', async () => {
    const fetchMock = mockFetch(new Response('{}', { status: 200 }));

    await apiRequest({ actAsStaff: true }, '/ledgers/mine');

    const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(init.headers).toEqual({ Accept: 'application/json', 'X-Act-As': 'staff' });
  });

  it('parses the error contract', async () => {
    mockFetch(
      new Response(
        JSON.stringify({ error: { code: 'CONFLICT', message: 'Entry changed', details: { id: 'x' } } }),
        { status: 409 },
      ),
    );

    const error = await apiRequest(identity, '/ledgers/x/review').catch((e) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 409, code: 'CONFLICT', message: 'Entry changed', details: { id: 'x' } });
  });

  it('falls back when the error body is not the contract', async () => {
    mockFetch(new Response('<html>Bad gateway</html>', { status: 502 }));

    const error = await apiRequest(identity, '/metrics').catch((e) => e);

    expect(error).toMatchObject({ status: 502, code: 'INTERNAL_ERROR' });
  });

  it('reports a network failure', async () => {
    mockFetch(new TypeError('fetch failed'));

    const error = await apiRequest(identity, '/categories').catch((e) => e);

    expect(error).toMatchObject({ status: 0, code: 'NETWORK_ERROR' });
  });

  it('rejects a success response that is not JSON', async () => {
    mockFetch(new Response('ok', { status: 200 }));

    const error = await apiRequest(identity, '/categories').catch((e) => e);

    expect(error).toMatchObject({ code: 'INVALID_RESPONSE' });
  });
});
