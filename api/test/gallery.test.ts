import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import sharp from 'sharp';
import sequelize, { setupDatabase } from '../src/database.js';
import { GalleryItem } from '../src/models/index.js';
import { UploadService } from '../src/utils/UploadService.js';
import { createTestApp } from './helpers/app.js';

const URL_BASE = '/api/v1/gallery';
const app = createTestApp();
let uploadsDir: string;

async function loggedInAgent (): Promise<ReturnType<typeof request.agent>> {
    const agent = request.agent(app);
    await agent.post('/test/login').expect(200);
    return agent;
}

async function testImage (width = 2400, height = 1350): Promise<Buffer> {
    return await sharp({ create: { width, height, channels: 3, background: '#d18d1f' } }).jpeg().toBuffer();
}

function storedFiles (): string[] {
    try {
        return readdirSync(join(uploadsDir, 'gallery')).sort();
    } catch {
        return [];
    }
}

beforeEach(async () => {
    uploadsDir = mkdtempSync(join(tmpdir(), 'gallery-test-'));
    Object.defineProperty(UploadService, 'UPLOADS_BASE_PATH', { value: uploadsDir });
    await sequelize.sync({ force: true });
});

afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    rmSync(uploadsDir, { recursive: true, force: true });
});

describe('write routes require a login', () => {
    it.each([
        ['post', '/image'],
        ['post', '/video'],
        ['put', '/1'],
        ['delete', '/1']
    ] as const)('%s %s is 401', async (method, url) => {
        await GalleryItem.create({ image: 'a', width: 1, height: 1 });

        await request(app)[method](URL_BASE + url).send({ title: 'x' }).expect(401);

        expect((await GalleryItem.findAll()).map(i => i.title)).toEqual(['']);
    });
});

describe('POST /image', () => {
    it('stores the image in all widths with the username as author and lists it publicly', async () => {
        const agent = await loggedInAgent();

        const { body: item } = await agent.post(`${URL_BASE}/image`).type('image/jpeg').send(await testImage()).expect(201);

        expect(item).toMatchObject({ width: 1920, height: 1080, youtubeId: null, title: '', author: 'testuser', size: 'half' });
        expect(storedFiles()).toEqual([1920, 480, 960].map(w => `${item.image as string}-${w}.webp`));

        const list = await request(app).get(URL_BASE).expect(200);
        expect(list.body).toEqual([item]);
    });

    it('does not enlarge small images and removes metadata', async () => {
        const agent = await loggedInAgent();
        const image = await sharp(await testImage(600, 400)).withExif({ IFD0: { Copyright: 'secret' } }).jpeg().toBuffer();

        const { body: item } = await agent.post(`${URL_BASE}/image`).type('image/jpeg').send(image).expect(201);

        expect(item).toMatchObject({ width: 600, height: 400 });
        const metadata = await sharp(join(uploadsDir, 'gallery', `${item.image as string}-1920.webp`)).metadata();
        expect(metadata).toMatchObject({ format: 'webp', width: 600 });
        expect(metadata.exif).toBeUndefined();
    });

    it.each([
        ['image/svg+xml', '<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"><script>alert(1)</script></svg>'],
        ['image/png', '<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"></svg>'],
        ['image/jpeg', 'not an image'],
        ['text/plain', 'not an image']
    ])('is 415 for %s with content %j', async (type, content) => {
        vi.spyOn(console, 'warn').mockImplementation(() => {});
        const agent = await loggedInAgent();

        await agent.post(`${URL_BASE}/image`).type(type).send(Buffer.from(content)).expect(415);

        expect(await GalleryItem.count()).toBe(0);
        expect(storedFiles()).toEqual([]);
    });

    it('can only decode the allowed formats', async () => {
        const pixel = sharp({ create: { width: 1, height: 1, channels: 3, background: 'red' } });

        for (const format of ['jpeg', 'png', 'webp'] as const) {
            // eslint-disable-next-line no-await-in-loop -- only three tiny images
            expect(await sharp(await pixel.clone().toFormat(format).toBuffer()).metadata()).toMatchObject({ format });
        }
        for (const format of ['gif', 'tiff', 'avif'] as const) {
            // eslint-disable-next-line no-await-in-loop -- see above
            await expect(sharp(await pixel.clone().toFormat(format).toBuffer()).metadata()).rejects.toThrow();
        }
        await expect(sharp(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"></svg>')).metadata()).rejects.toThrow();
    });

    it('is 413 for a file which is too large', async () => {
        const agent = await loggedInAgent();

        await agent.post(`${URL_BASE}/image`).type('image/png').send(Buffer.alloc(41 * 1024 * 1024)).expect(413);
    });
});

describe('POST /video', () => {
    it('takes title, author and thumbnail from YouTube', async () => {
        const thumbnail = await testImage(480, 360);
        const fetchMock = vi.fn(async (url: string) => {
            if (url.startsWith('https://www.youtube.com/oembed?')) return Response.json({ title: 'Mountain Lion', author_name: 'Adler' });
            if (url.endsWith('/hqdefault.jpg')) return new Response(new Uint8Array(thumbnail));
            return new Response(null, { status: 404 });
        });
        vi.stubGlobal('fetch', fetchMock);
        const agent = await loggedInAgent();

        const res = await agent.post(`${URL_BASE}/video`).send({ url: 'https://youtu.be/dQw4w9WgXcQ' }).expect(201);

        expect(res.body).toMatchObject({ youtubeId: 'dQw4w9WgXcQ', title: 'Mountain Lion', author: 'Adler', width: 480, height: 360 });
        expect(fetchMock.mock.calls.map(([url]) => url).slice(1)).toEqual([
            'https://i.ytimg.com/vi/dQw4w9WgXcQ/maxresdefault.jpg',
            'https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg'
        ]);
        expect(storedFiles()).toHaveLength(3);
    });

    it('is 422 for other links, without requesting them', async () => {
        const fetchMock = vi.fn();
        vi.stubGlobal('fetch', fetchMock);
        const agent = await loggedInAgent();

        await agent.post(`${URL_BASE}/video`).send({ url: 'http://localhost/watch?v=dQw4w9WgXcQ' }).expect(422);
        await agent.post(`${URL_BASE}/video`).send({}).expect(422);

        expect(fetchMock).not.toHaveBeenCalled();
    });

    it.each([[404, 422], [401, 422], [503, 502]])('turns a %i of YouTube into a %i', async (youtubeStatus, status) => {
        vi.stubGlobal('fetch', vi.fn(async () => new Response(null, { status: youtubeStatus })));
        const agent = await loggedInAgent();

        await agent.post(`${URL_BASE}/video`).send({ url: 'https://youtu.be/dQw4w9WgXcQ' }).expect(status);

        expect(await GalleryItem.count()).toBe(0);
    });
});

describe('token', () => {
    const TOKEN = 'a'.repeat(40);
    const auth = { Authorization: `Bearer ${TOKEN}` };

    beforeEach(() => { vi.stubEnv('GALLERY_TOKEN', TOKEN); });
    afterEach(() => { vi.unstubAllEnvs(); });

    it('adds an image with all fields, but does not expose its source', async () => {
        const res = await request(app).post(`${URL_BASE}/image`).set(auth).type('image/jpeg')
            .query({ title: 'Altes Bild', author: 'nomisum', size: 'third', createdAt: '2015-03-04', source: 'old:a b.jpg' })
            .send(await testImage(50, 50)).expect(201);

        expect(res.body).toMatchObject({ title: 'Altes Bild', author: 'nomisum', size: 'third', createdAt: '2015-03-04T00:00:00.000Z' });
        expect(res.body).not.toHaveProperty('source');
        expect((await request(app).get(URL_BASE)).body[0]).not.toHaveProperty('source');
        expect((await GalleryItem.findOne())?.source).toBe('old:a b.jpg');
    });

    it('does not add the same source twice', async () => {
        const send = async (): Promise<request.Response> => await request(app).post(`${URL_BASE}/image`).set(auth).type('image/jpeg')
            .query({ source: 'discord:1' }).send(await testImage(50, 50));

        const first = await send();
        const second = await send();

        expect([first.status, second.status]).toEqual([201, 200]);
        expect(second.body.id).toBe(first.body.id);
        expect(storedFiles()).toHaveLength(3);
    });

    it('adds the same source only once, even if it is sent in parallel', async () => {
        const image = await testImage(50, 50);
        const responses = await Promise.all([1, 2, 3].map(async () => await request(app).post(`${URL_BASE}/image`).set(auth).type('image/jpeg')
            .query({ source: 'discord:1' }).send(image)));

        expect(responses.map(r => r.status).sort((a, b) => a - b)).toEqual([200, 200, 201]);
        expect(new Set(responses.map(r => (r.body as GalleryItem).id)).size).toBe(1);
        expect(await GalleryItem.count()).toBe(1);
        expect(storedFiles()).toHaveLength(3);
    });

    it('adds items without a source independently', async () => {
        for (const width of [50, 60]) {
            // eslint-disable-next-line no-await-in-loop -- one after the other on purpose
            await request(app).post(`${URL_BASE}/image`).set(auth).type('image/jpeg').send(await testImage(width, 50)).expect(201);
        }
        expect(await GalleryItem.count()).toBe(2);
    });

    it('prefers the given fields over those of YouTube and skips known videos', async () => {
        const thumbnail = await testImage(480, 360);
        const fetchMock = vi.fn(async (url: string) => url.includes('oembed')
            ? Response.json({ title: 'Mountain Lion', author_name: 'Channel' })
            : new Response(new Uint8Array(thumbnail)));
        vi.stubGlobal('fetch', fetchMock);
        const body = { url: 'https://youtu.be/dQw4w9WgXcQ', author: 'nomisum', source: 'discord:2' };

        const res = await request(app).post(`${URL_BASE}/video`).set(auth).send(body).expect(201);
        expect(res.body).toMatchObject({ title: 'Mountain Lion', author: 'nomisum', youtubeId: 'dQw4w9WgXcQ' });

        fetchMock.mockClear();
        await request(app).post(`${URL_BASE}/video`).set(auth).send(body).expect(200);
        expect(fetchMock).not.toHaveBeenCalled();
    });

    it.each([
        { size: 'huge' },
        { size: ['full', 'half'] },
        { createdAt: 'yesterday' },
        { createdAt: '2020-W10' },
        { createdAt: ['2020-01-01', '2021-01-01'] },
        { title: 'x'.repeat(201) },
        { source: '' }
    ])('is 422 for %j', async (query) => {
        await request(app).post(`${URL_BASE}/image`).set(auth).type('image/jpeg').query(query).send(await testImage(50, 50)).expect(422);
        expect(storedFiles()).toEqual([]);
    });

    it('can not change or delete items', async () => {
        const { id } = await GalleryItem.create({ image: 'a', width: 1, height: 1 });

        await request(app).put(`${URL_BASE}/${id}`).set(auth).send({ title: 'x' }).expect(401);
        await request(app).delete(`${URL_BASE}/${id}`).set(auth).expect(401);
    });

    it.each([
        ['a wrong token', TOKEN, 'b'.repeat(40)],
        ['no configured token', '', TOKEN],
        ['a configured token which is too short', 'short', 'short']
    ])('is 401 for %s', async (_, configured, sent) => {
        vi.stubEnv('GALLERY_TOKEN', configured);

        await request(app).post(`${URL_BASE}/image`).set('Authorization', `Bearer ${sent}`).type('image/jpeg').send(await testImage(50, 50)).expect(401);

        expect(await GalleryItem.count()).toBe(0);
    });
});

describe('setupDatabase', () => {
    it('adds the source to a table which was created without it and keeps its items', async () => {
        await sequelize.getQueryInterface().dropTable('GalleryItems');
        await sequelize.query('CREATE TABLE `GalleryItems` (`id` INTEGER PRIMARY KEY AUTOINCREMENT, `image` TEXT NOT NULL, `width` INTEGER NOT NULL, `height` INTEGER NOT NULL, `youtubeId` TEXT DEFAULT NULL, `title` TEXT DEFAULT \'\', `author` TEXT DEFAULT \'\', `size` TEXT DEFAULT \'half\', `createdAt` DATETIME NOT NULL, `updatedAt` DATETIME NOT NULL)');
        await sequelize.query('INSERT INTO `GalleryItems` (`image`, `width`, `height`, `createdAt`, `updatedAt`) VALUES (\'a\', 1, 1, \'2026-01-01\', \'2026-01-01\')');

        await setupDatabase();
        await setupDatabase();

        expect((await GalleryItem.findAll()).map(i => [i.image, i.source])).toEqual([['a', null]]);
        await GalleryItem.create({ image: 'b', width: 1, height: 1, source: 'x' });
        await expect(GalleryItem.create({ image: 'c', width: 1, height: 1, source: 'x' })).rejects.toThrow();
    });
});

describe('existing items', () => {
    it('GET sorts the newest item first', async () => {
        await GalleryItem.create({ image: 'new', width: 1, height: 1, createdAt: new Date('2026-01-01') });
        await GalleryItem.create({ image: 'old', width: 1, height: 1, createdAt: new Date('2015-01-01') });

        const res = await request(app).get(URL_BASE).expect(200);

        expect((res.body as GalleryItem[]).map(i => i.image)).toEqual(['new', 'old']);
    });

    it('PUT updates only title, author and size', async () => {
        const { id } = await GalleryItem.create({ image: 'a', width: 1, height: 1, author: 'nomisum' });
        const agent = await loggedInAgent();

        const res = await agent.put(`${URL_BASE}/${id}`).send({ title: ' Touchdown ', size: 'full', image: '../../x' }).expect(200);

        expect(res.body).toMatchObject({ id, title: 'Touchdown', author: 'nomisum', size: 'full', image: 'a' });
    });

    it('PUT changes the year and thereby the order, null removes the date', async () => {
        const createdAt = new Date('2018-03-04T05:06:07.000Z');
        const [a, b] = await GalleryItem.bulkCreate(['a', 'b'].map(image => ({ image, width: 1, height: 1, title: image, createdAt })));
        const agent = await loggedInAgent();
        const images = async (): Promise<string[]> => ((await request(app).get(URL_BASE)).body as GalleryItem[]).map(i => i.image);

        const changed = await agent.put(`${URL_BASE}/${a.id}`).send({ year: 2019 }).expect(200);
        expect(changed.body).toMatchObject({ title: 'a', createdAt: '2019-07-01T12:00:00.000Z' });
        expect(await images()).toEqual(['a', 'b']);

        const removed = await agent.put(`${URL_BASE}/${a.id}`).send({ year: null }).expect(200);
        expect(removed.body).toMatchObject({ title: 'a', createdAt: '2000-01-01T12:00:00.000Z' });
        expect(await images()).toEqual(['b', 'a']);

        // the exact date stays, if the year isn't sent
        const renamed = await agent.put(`${URL_BASE}/${b.id}`).send({ title: 'x' }).expect(200);
        expect(renamed.body).toMatchObject({ title: 'x', createdAt: createdAt.toISOString() });
    });

    it.each([
        [2, '2019-02-15'],
        [7, '2019-07-15'],
        [12, '2019-12-15'],
        [null, '2019-07-01']
    ])('PUT changes the month to %j together with the year', async (month, date) => {
        const { id } = await GalleryItem.create({ image: 'a', width: 1, height: 1, createdAt: new Date('2018-03-04T05:06:07.000Z') });
        const agent = await loggedInAgent();

        const res = await agent.put(`${URL_BASE}/${id}`).send({ year: 2019, month }).expect(200);

        expect(res.body).toMatchObject({ createdAt: `${date}T12:00:00.000Z` });
    });

    it.each([
        ...[0, 13, 1.5, '5', [5], ''].map(month => ({ year: 2019, month })),
        { month: 5 },
        { year: null, month: 5 },
        { year: 2026, month: 6 } // in the future
    ])('PUT is 422 for %j', async (values) => {
        vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-05-10T12:00:00Z') });
        const { id } = await GalleryItem.create({ image: 'a', width: 1, height: 1 });
        const agent = await loggedInAgent();

        await agent.put(`${URL_BASE}/${id}`).send(values).expect(422);
        await agent.put(`${URL_BASE}/${id}`).send({ year: 2026, month: 5 }).expect(200);
    });

    it.each([2000, new Date().getFullYear() + 1, 2015.5, '2015', [2015], ''])('PUT is 422 for the year %j', async (year) => {
        const { id } = await GalleryItem.create({ image: 'a', width: 1, height: 1 });
        const agent = await loggedInAgent();

        await agent.put(`${URL_BASE}/${id}`).send({ year }).expect(422);
    });

    it('PUT is 422 for an invalid size and 404 for an unknown item', async () => {
        const { id } = await GalleryItem.create({ image: 'a', width: 1, height: 1 });
        const agent = await loggedInAgent();

        await agent.put(`${URL_BASE}/${id}`).send({ size: 'huge' }).expect(422);
        await agent.put(`${URL_BASE}/${id}`).send({ size: ['full'] }).expect(422);
        await agent.put(`${URL_BASE}/999`).send({ size: 'full' }).expect(404);
    });

    it('DELETE removes the item and its files and logs who did it', async () => {
        const log = vi.spyOn(console, 'log').mockImplementation(() => {});
        const agent = await loggedInAgent();
        const { body: keep } = await agent.post(`${URL_BASE}/image`).type('image/jpeg').send(await testImage(50, 50)).expect(201);
        const { body: item } = await agent.post(`${URL_BASE}/image`).type('image/jpeg').send(await testImage(50, 50)).expect(201);

        await agent.delete(`${URL_BASE}/${item.id as number}`).expect(200);

        expect((await GalleryItem.findAll()).map(i => i.id)).toEqual([keep.id]);
        expect(log).toHaveBeenCalledExactlyOnceWith('Gallery item deleted', JSON.stringify({ id: item.id, title: '', youtubeId: null, sub: 'test-user', username: 'testuser' }));
        expect(storedFiles()).toHaveLength(3);
        await agent.delete(`${URL_BASE}/${item.id as number}`).expect(404);
    });
});
