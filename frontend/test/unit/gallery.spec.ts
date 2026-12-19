import { describe, expect, it, vi } from 'vitest';
import { errorMessage, imageSrcset, loadGalleryPage, uploadGalleryImage, type GalleryItem } from '@/services/gallery';
import ResponseError from '@/services/utils/ResponseError';

const item: GalleryItem = { id: 1, image: 'abc', width: 1920, height: 1080, youtubeId: null, title: '', author: '', size: 'half', createdAt: '2026-01-01T12:00:00.000Z' };

describe('imageSrcset', () => {
    const base = 'https://gruppe-adler.de/uploads/gallery/abc';

    it('lists all variants', () => {
        expect(imageSrcset(item)).toBe(`${base}-480.webp 480w, ${base}-960.webp 960w, ${base}-1920.webp 1920w`);
    });

    it('uses the actual width of images which were not enlarged', () => {
        expect(imageSrcset({ ...item, width: 600 })).toBe(`${base}-480.webp 480w, ${base}-960.webp 600w, ${base}-1920.webp 600w`);
    });
});

describe('loadGalleryPage', () => {
    it.each([
        ['the newest items', undefined, '?limit=24'],
        ['the items after the last one', item, '?limit=24&beforeDate=2026-01-01T12%3A00%3A00.000Z&beforeId=1']
    ])('requests %s', async (_, last, query) => {
        const fetchMock = vi.fn(async () => Response.json([item]));
        vi.stubGlobal('fetch', fetchMock);

        expect(await loadGalleryPage(last)).toEqual([item]);

        expect(fetchMock).toHaveBeenCalledExactlyOnceWith(`https://gruppe-adler.de/api/v1/gallery${query}`, { credentials: 'include' });
    });
});

describe('uploadGalleryImage', () => {
    it('sends the file itself with its MIME type', async () => {
        const fetchMock = vi.fn(async () => Response.json(item));
        vi.stubGlobal('fetch', fetchMock);
        const file = new File(['PNGDATA'], 'a.png', { type: 'image/png' });

        expect(await uploadGalleryImage(file)).toEqual(item);

        expect(fetchMock).toHaveBeenCalledWith('https://gruppe-adler.de/api/v1/gallery/image', {
            method: 'POST', credentials: 'include', headers: { 'Content-Type': 'image/png' }, body: file
        });
    });
});

describe('errorMessage', () => {
    it.each([
        [new ResponseError(new Response(null, { status: 401 })), 'Du bist nicht (mehr) angemeldet.'],
        [new ResponseError(new Response('<html>', { status: 413 })), 'Datei ist zu groß (max. 40 MB).'],
        [new ResponseError(Response.json({ error: 'Kein Video' }, { status: 422 })), 'Kein Video'],
        [new ResponseError(new Response(null, { status: 500, statusText: 'Oops' })), '500 - Oops'],
        [new TypeError('Failed to fetch'), 'Server nicht erreichbar.']
    ])('%s', async (err, message) => {
        expect(await errorMessage(err)).toBe(message);
    });
});
