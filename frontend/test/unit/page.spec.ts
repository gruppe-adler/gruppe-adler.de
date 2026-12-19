import { describe, expect, it, vi } from 'vitest';
import { loadPage, saveContainerOrder, uploadImage, type Container } from '@/services/page';

function container (id: number, index: number): Container {
    return { id, index, heading: '', content: '', footer: '', headerColor: null, headerImage: null, pinnedImage: null, pageSlug: '/test' };
}

describe('loadPage', () => {
    it('requests the page by path and sorts its containers by index', async () => {
        const fetchMock = vi.fn(async () => Response.json({
            slug: '/test',
            containers: [container(1, 2), container(2, 0), container(3, 1)]
        }));
        vi.stubGlobal('fetch', fetchMock);

        const page = await loadPage('/test');

        expect(fetchMock).toHaveBeenCalledWith('https://gruppe-adler.de/api/v1/page/test', { credentials: 'include' });
        expect(page.containers.map(c => c.id)).toEqual([2, 3, 1]);
    });
});

describe('saveContainerOrder', () => {
    function mockUpdates (onRequest: (call: number) => void = () => {}) {
        const updates: Array<{ id: number; index: number }> = [];
        vi.stubGlobal('fetch', vi.fn(async (url: string, init: RequestInit) => {
            expect(init.method).toBe('PUT');
            const body = JSON.parse(init.body as string);
            expect(url).toBe(`https://gruppe-adler.de/api/v1/container/${body.id}`);
            updates.push(body);
            onRequest(updates.length);
            return Response.json({});
        }));
        return updates;
    }

    it('only updates containers whose position changed', async () => {
        const updates = mockUpdates();
        const containers = [container(1, 0), container(3, 2), container(2, 1), container(4, 3)];

        expect(await saveContainerOrder(containers)).toBe(true);

        expect(updates).toEqual([{ id: 3, index: 1 }, { id: 2, index: 2 }]);
        expect(containers.map(c => c.index)).toEqual([0, 1, 2, 3]);
    });

    it('resolves duplicate indices', async () => {
        const updates = mockUpdates();

        await saveContainerOrder([container(2, 0), container(1, 0), container(3, 0)]);

        expect(updates).toEqual([{ id: 1, index: 1 }, { id: 3, index: 2 }]);
    });

    it('does not send containers which do not exist yet', async () => {
        const updates = mockUpdates();
        const containers: Container[] = [{ ...container(9, 1), new: true }, { ...container(8, 0), new: true }];

        expect(await saveContainerOrder(containers)).toBe(false);

        expect(updates).toEqual([]);
        expect(containers.map(c => c.index)).toEqual([0, 1]);
    });

    it('picks up containers moved while it is running', async () => {
        const containers = [container(2, 1), container(1, 0), container(3, 2)];
        const stored = new Map(containers.map(c => [c.id, c.index]));
        const updates = mockUpdates(call => { if (call === 1) containers.reverse(); });

        await saveContainerOrder(containers);

        for (const { id, index } of updates) stored.set(id, index);
        expect(containers.map(c => c.id)).toEqual([3, 1, 2]);
        expect(containers.map(c => stored.get(c.id))).toEqual([0, 1, 2]);
    });

    it('keeps the stored index of a container if updating it fails', async () => {
        vi.stubGlobal('fetch', vi.fn(async () => new Response(null, { status: 500 })));
        const containers = [container(2, 1), container(1, 0)];

        await expect(saveContainerOrder(containers)).rejects.toMatchObject({ type: 'ResponseError' });

        expect(containers.map(c => c.index)).toEqual([1, 0]);
    });
});

describe('uploadImage', () => {
    it('uploads the decoded data URL with its MIME type and returns the public URL', async () => {
        vi.stubGlobal('window', { atob });
        const fetchMock = vi.fn(async () => Response.json({ fileName: 'abc.png' }));
        vi.stubGlobal('fetch', fetchMock);

        const url = await uploadImage(`data:image/png;base64,${btoa('PNGDATA')}`);

        expect(url).toBe('https://gruppe-adler.de/uploads/abc.png');

        const [input, init] = fetchMock.mock.calls[0] as unknown as [RequestInfo, RequestInit];
        expect(input).toBe('https://gruppe-adler.de/api/v1/upload');
        expect(init).toMatchObject({ method: 'POST', credentials: 'include', headers: { 'Content-Type': 'image/png' } });

        const body = init?.body as Blob;
        expect(body.type).toBe('image/png');
        expect(await body.text()).toBe('PNGDATA');
    });
});
