import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchEvents, isInFuture } from '@/services/events';

describe('isInFuture', () => {
    beforeEach(() => {
        vi.useFakeTimers({ now: new Date('2026-06-15T12:00:00Z') });
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it.each([
        ['later today', '2026-06-15T20:00:00Z', true],
        ['earlier today', '2026-06-15T00:00:00Z', true],
        ['tomorrow', '2026-06-16T08:00:00Z', true],
        ['yesterday evening', '2026-06-14T23:59:59Z', false],
        ['last year', '2025-06-15T12:00:00Z', false]
    ])('%s is %s', (_, date, expected) => {
        expect(isInFuture(new Date(date))).toBe(expected);
    });
});

describe('fetchEvents', () => {
    it('loads events with credentials and parses their dates', async () => {
        const fetchMock = vi.fn(async () => Response.json([
            { title: 'Mission', date: '2026-06-20T18:00:00.000Z', url: 'https://arma.events/e/x', attendance: [10, 2] }
        ]));
        vi.stubGlobal('fetch', fetchMock);

        const events = await fetchEvents();

        expect(fetchMock).toHaveBeenCalledWith('https://gruppe-adler.de/api/v1/events', { credentials: 'include' });
        expect(events).toEqual([
            { title: 'Mission', date: new Date('2026-06-20T18:00:00.000Z'), url: 'https://arma.events/e/x', attendance: [10, 2] }
        ]);
    });
});
