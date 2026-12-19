import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import sharp from 'sharp';
import sequelize from '../src/database.js';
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

    it('PUT is 422 for an invalid size and 404 for an unknown item', async () => {
        const { id } = await GalleryItem.create({ image: 'a', width: 1, height: 1 });
        const agent = await loggedInAgent();

        await agent.put(`${URL_BASE}/${id}`).send({ size: 'huge' }).expect(422);
        await agent.put(`${URL_BASE}/999`).send({ size: 'full' }).expect(404);
    });

    it('DELETE removes the item and its files', async () => {
        const agent = await loggedInAgent();
        const { body: keep } = await agent.post(`${URL_BASE}/image`).type('image/jpeg').send(await testImage(50, 50)).expect(201);
        const { body: item } = await agent.post(`${URL_BASE}/image`).type('image/jpeg').send(await testImage(50, 50)).expect(201);

        await agent.delete(`${URL_BASE}/${item.id as number}`).expect(200);

        expect((await GalleryItem.findAll()).map(i => i.id)).toEqual([keep.id]);
        expect(storedFiles()).toHaveLength(3);
        await agent.delete(`${URL_BASE}/${item.id as number}`).expect(404);
    });
});
