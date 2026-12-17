import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import fetch from 'node-fetch';
import { ArmaEventsService } from '../src/utils/EventsService.js';

vi.mock('node-fetch', () => ({ default: vi.fn() }));

const fetchMock = vi.mocked(fetch);

const NOW = new Date('2026-06-15T12:00:00Z');

interface RawEvent {
    title: string
    date: string | null
    attending?: number
    maybe?: number
}

function respondWith (events: RawEvent[]): void {
    fetchMock.mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
            data: {
                events: {
                    nodes: events.map((e, i) => ({
                        id: String(i),
                        title: e.title,
                        slug: `event-${i}`,
                        community: { slug: 'gruppe-adler' },
                        date: e.date,
                        attendingUsers: e.attending === undefined ? null : { totalCount: e.attending },
                        potentiallyAttendingUsers: e.maybe === undefined ? null : { totalCount: e.maybe }
                    }))
                }
            }
        })
    } as any);
}

/** One event per day, `count` days before NOW */
function pastEvents (count: number): RawEvent[] {
    return Array.from({ length: count }, (_, i) => ({
        title: `past ${i + 1}`,
        date: new Date(NOW.getTime() - (i + 1) * 24 * 60 * 60 * 1000).toISOString()
    }));
}

describe('ArmaEventsService', () => {
    let service: ArmaEventsService;

    beforeAll(() => {
        vi.useFakeTimers({ now: NOW });
        respondWith([]);
        service = ArmaEventsService.getInstance();
    });

    afterAll(() => {
        vi.useRealTimers();
    });

    beforeEach(() => {
        fetchMock.mockReset();
    });

    it('is a singleton', () => {
        expect(ArmaEventsService.getInstance()).toBe(service);
    });

    it('maps events to url, title, date and attendance', async () => {
        respondWith([{ title: 'Mission', date: '2026-06-10T18:00:00Z', attending: 12, maybe: 3 }]);

        await service.cacheEvents();

        const { events } = await service.getEvents();
        expect(events).toEqual([{
            title: 'Mission',
            date: new Date('2026-06-10T18:00:00Z'),
            url: 'https://arma.events/e/gruppe-adler/event-0',
            attendance: [12, 3]
        }]);
    });

    it('defaults missing attendance to 0', async () => {
        respondWith([{ title: 'Mission', date: '2026-06-10T18:00:00Z' }]);

        await service.cacheEvents();

        const { events } = await service.getEvents();
        expect(events[0].attendance).toEqual([0, 0]);
    });

    it('keeps only the next upcoming event, newest first', async () => {
        respondWith([
            { title: 'far future', date: '2026-07-01T18:00:00Z' },
            ...pastEvents(2),
            { title: 'next', date: '2026-06-20T18:00:00Z' }
        ]);

        await service.cacheEvents();

        const { events } = await service.getEvents();
        expect(events.map(e => e.title)).toEqual(['next', 'past 1', 'past 2']);
    });

    it('treats an event earlier today as upcoming', async () => {
        respondWith([
            { title: 'tomorrow', date: '2026-06-16T18:00:00Z' },
            { title: 'this morning', date: '2026-06-15T08:00:00Z' },
            ...pastEvents(1)
        ]);

        await service.cacheEvents();

        const { events } = await service.getEvents();
        expect(events.map(e => e.title)).toEqual(['this morning', 'past 1']);
    });

    it('returns at most 10 events', async () => {
        respondWith([{ title: 'next', date: '2026-06-20T18:00:00Z' }, ...pastEvents(15)]);

        await service.cacheEvents();

        const { events } = await service.getEvents();
        expect(events).toHaveLength(10);
        expect(events[0].title).toBe('next');
        expect(events[9].title).toBe('past 9');
    });

    it('returns the 10 most recent events if none is upcoming', async () => {
        respondWith(pastEvents(15));

        await service.cacheEvents();

        const { events } = await service.getEvents();
        expect(events.map(e => e.title)).toEqual(pastEvents(10).map(e => e.title));
    });

    it('only bumps lastModified when the events change', async () => {
        respondWith(pastEvents(3));
        await service.cacheEvents();
        const { lastModified: first } = await service.getEvents();

        vi.advanceTimersByTime(1000);
        await service.cacheEvents();
        expect((await service.getEvents()).lastModified).toEqual(first);

        respondWith(pastEvents(4));
        await service.cacheEvents();
        expect((await service.getEvents()).lastModified.getTime()).toBeGreaterThan(first.getTime());
    });

    it('rejects and keeps the cache on HTTP errors', async () => {
        respondWith(pastEvents(2));
        await service.cacheEvents();

        fetchMock.mockResolvedValue({ ok: false, status: 502 } as any);

        await expect(service.cacheEvents()).rejects.toThrow('Status: 502');
        expect((await service.getEvents()).events).toHaveLength(2);
    });

    it('rejects on GraphQL errors', async () => {
        vi.spyOn(console, 'error').mockImplementation(() => {});
        fetchMock.mockResolvedValue({
            ok: true,
            status: 200,
            json: async () => ({ data: null, errors: [{ message: 'boom' }] })
        } as any);

        await expect(service.cacheEvents()).rejects.toThrow('boom');
    });

    it('refreshes every 30 minutes', async () => {
        respondWith([]);

        await vi.advanceTimersByTimeAsync(30 * 60 * 1000);

        expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    it('logs a failed scheduled refresh instead of leaving an unhandled rejection', async () => {
        const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
        fetchMock.mockResolvedValue({ ok: false, status: 503 } as any);

        await vi.advanceTimersByTimeAsync(30 * 60 * 1000);

        expect(consoleError).toHaveBeenCalledWith('Failed to refresh arma.events events', expect.objectContaining({ message: expect.stringContaining('503') }));
    });
});
