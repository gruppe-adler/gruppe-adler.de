import { describe, expect, it, vi } from 'vitest';
import { fetchJSON } from '@/services/utils';
import ResponseError from '@/services/utils/ResponseError';

describe('fetchJSON', () => {
    it('returns the parsed body and sends cookies', async () => {
        const fetchMock = vi.fn(async () => Response.json({ ok: true }));
        vi.stubGlobal('fetch', fetchMock);

        await expect(fetchJSON('/api', { method: 'POST' })).resolves.toEqual({ ok: true });
        expect(fetchMock).toHaveBeenCalledWith('/api', { credentials: 'include', method: 'POST' });
    });

    it('throws a ResponseError carrying the response for non-2xx status', async () => {
        vi.stubGlobal('fetch', vi.fn(async () => new Response('', { status: 404, statusText: 'Not Found' })));

        const error = await fetchJSON('/api').catch((e: unknown) => e);

        expect(ResponseError.is(error)).toBe(true);
        expect((error as ResponseError).message).toBe('Not Found');
        expect((error as ResponseError).response.status).toBe(404);
    });
});

describe('ResponseError.is', () => {
    it('only accepts ResponseErrors', () => {
        expect(ResponseError.is(new ResponseError(new Response('', { status: 500 })))).toBe(true);
        expect(ResponseError.is(new Error('x'))).toBe(false);
        expect(ResponseError.is({})).toBe(false);
    });
});
