import { describe, expect, it, vi } from 'vitest';
import { errorMessage, groupByYear, imageSrcset, monthID, monthOf, uploadGalleryImage, type GalleryItem } from '@/services/gallery';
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

describe('groupByYear', () => {
    const groups = (dates: string[]) => groupByYear(dates.map((date, id) => ({ ...item, id, createdAt: `${date}T12:00:00.000Z` })))
        .map(year => [year.heading, year.months.map(month => [month.heading, month.items.map(i => i.id)])]);

    it('groups by year and month in the given order, images without a known date have their own group', () => {
        expect(groups(['2019-05-20', '2019-05-01', '2019-03-04', '2015-03-04', '2000-01-01'])).toEqual([
            ['2019', [['Mai', [0, 1]], ['März', [2]]]],
            ['2015', [['März', [3]]]],
            ['Ohne Datum', [[null, [4]]]]
        ]);
    });

    it('puts images without a known month at the end of their year', () => {
        expect(groups(['2019-08-01', '2019-07-15', '2019-07-01', '2019-03-04', '2015-07-01'])).toEqual([
            ['2019', [['August', [0]], ['Juli', [1]], ['März', [3]], ['Ohne Monat', [2]]]],
            ['2015', [[null, [4]]]]
        ]);
    });

    it('is empty without items', () => {
        expect(groupByYear([])).toEqual([]);
    });
});

describe('monthID', () => {
    it('differs between the same months of different years', () => {
        const years = groupByYear(['2019-03-04', '2019-07-01', '2015-03-04'].map(date => ({ ...item, createdAt: `${date}T12:00:00.000Z` })));
        expect(years.flatMap(year => year.months.map(month => monthID(year, month)))).toEqual(['2019-märz', '2019-ohne-monat', '2015-märz']);
    });
});

describe('monthOf', () => {
    it.each([
        ['2019-07-15T12:00:00.000Z', 7],
        ['2019-07-01T12:00:01.000Z', 7], // an exact date
        ['2019-07-01T12:00:00.000Z', null],
        ['2000-01-01T12:00:00.000Z', null]
    ])('%s', (createdAt, month) => {
        expect(monthOf({ ...item, createdAt })).toBe(month);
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
