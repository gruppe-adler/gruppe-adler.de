import { describe, expect, it, vi } from 'vitest';
import { loadPage, uploadImage, type Container } from '@/services/page';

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
