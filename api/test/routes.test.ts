import { beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import sequelize from '../src/database.js';
import { Page } from '../src/models/index.js';
import { createTestApp } from './helpers/app.js';

const app = createTestApp();

async function loggedInAgent (): Promise<ReturnType<typeof request.agent>> {
    const agent = request.agent(app);
    await agent.post('/test/login').expect(200);
    return agent;
}

async function createPage (slug = '/test'): Promise<void> {
    await Page.create({ slug, title: 'Test' });
}

beforeEach(async () => {
    await sequelize.sync({ force: true });
});

describe('write routes require a login', () => {
    it.each([
        ['post', '/api/v1/page'],
        ['put', '/api/v1/page/test'],
        ['delete', '/api/v1/page/test'],
        ['post', '/api/v1/container'],
        ['put', '/api/v1/container/1'],
        ['delete', '/api/v1/container/1']
    ] as const)('%s %s is 401', async (method, url) => {
        await createPage();

        await request(app)[method](url).send({ slug: '/x', pageSlug: '/test' }).expect(401);

        expect(await Page.count()).toBe(1);
    });
});

describe('/api/v1/page', () => {
    it('GET is 404 for an unknown page', async () => {
        await request(app).get('/api/v1/page/nope').expect(404, { error: 'Page with slug \'/nope\' not found.' });
    });

    it('GET returns the page with defaults and caching headers', async () => {
        await createPage('/about/us');

        const res = await request(app).get('/api/v1/page/about/us').expect(200);

        expect(res.body).toMatchObject({ slug: '/about/us', title: 'Test', toc: true, priority: 0.5, description: '', containers: [] });
        expect(res.headers['cache-control']).toBe('no-cache');
        expect(res.headers['last-modified']).toBe(new Date(res.body.updatedAt).toUTCString());
    });

    it('POST creates a page', async () => {
        const agent = await loggedInAgent();

        const res = await agent.post('/api/v1/page').send({ slug: '/new', title: 'New', toc: 'false', priority: '0.8' }).expect(201);

        expect(res.body).toMatchObject({ slug: '/new', title: 'New', toc: false, priority: 0.8 });
        await request(app).get('/api/v1/page/new').expect(200);
    });

    it.each([
        { title: 'missing slug' },
        { slug: '/x', priority: 2 },
        { slug: '/x', toc: 'maybe' }
    ])('POST is 422 for %j', async (body) => {
        const agent = await loggedInAgent();

        const res = await agent.post('/api/v1/page').send(body).expect(422);

        expect(res.body.errors.length).toBeGreaterThan(0);
        expect(await Page.count()).toBe(0);
    });

    it('PUT updates only the given fields and ignores unknown ones', async () => {
        await createPage();
        const agent = await loggedInAgent();

        const res = await agent.put('/api/v1/page/test').send({ description: 'Hello', slug: '/hijacked' }).expect(200);

        expect(res.body).toMatchObject({ slug: '/test', title: 'Test', description: 'Hello' });
        expect(await Page.findByPk('/hijacked')).toBeNull();
    });

    it('PUT is 404 for an unknown page', async () => {
        const agent = await loggedInAgent();

        await agent.put('/api/v1/page/nope').send({ title: 'x' }).expect(404);
    });

    it('DELETE removes the page', async () => {
        await createPage();
        const agent = await loggedInAgent();

        await agent.delete('/api/v1/page/test').expect(200);

        await request(app).get('/api/v1/page/test').expect(404);
    });
});

describe('/api/v1/container', () => {
    it('POST creates a container that is returned with its page', async () => {
        await createPage();
        const agent = await loggedInAgent();

        const res = await agent.post('/api/v1/container').send({ pageSlug: '/test', heading: 'Hello', content: '**md**', index: '2' }).expect(201);

        expect(res.body).toMatchObject({ pageSlug: '/test', heading: 'Hello', content: '**md**', footer: '', index: 2, headerColor: null });

        const page = await request(app).get('/api/v1/page/test').expect(200);
        expect(page.body.containers).toHaveLength(1);
        expect(page.body.containers[0].id).toBe(res.body.id);
    });

    it('POST is 422 without pageSlug or with a wrong type', async () => {
        const agent = await loggedInAgent();

        await agent.post('/api/v1/container').send({ heading: 'Hello' }).expect(422);
        await agent.post('/api/v1/container').send({ pageSlug: '/test', heading: 42 }).expect(422);
    });

    it('PUT updates a container and allows clearing images', async () => {
        await createPage();
        const agent = await loggedInAgent();
        const { body: created } = await agent.post('/api/v1/container').send({ pageSlug: '/test', headerImage: 'a.png' }).expect(201);

        const res = await agent.put(`/api/v1/container/${created.id as number}`).send({ heading: 'Updated', headerImage: null }).expect(200);

        expect(res.body).toMatchObject({ id: created.id, heading: 'Updated', headerImage: null });
    });

    it('PUT is 422 for a non-numeric id and 404 for an unknown one', async () => {
        const agent = await loggedInAgent();

        await agent.put('/api/v1/container/abc').send({ heading: 'x' }).expect(422);
        await agent.put('/api/v1/container/999').send({ heading: 'x' }).expect(404);
    });

    it('DELETE removes the container from its page', async () => {
        await createPage();
        const agent = await loggedInAgent();
        const { body: created } = await agent.post('/api/v1/container').send({ pageSlug: '/test' }).expect(201);

        await agent.delete(`/api/v1/container/${created.id as number}`).expect(200);

        const page = await request(app).get('/api/v1/page/test').expect(200);
        expect(page.body.containers).toEqual([]);
    });

    it('changing a container bumps the page updatedAt', async () => {
        vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-01-01T00:00:00Z') });
        try {
            await createPage();
            const agent = await loggedInAgent();

            vi.setSystemTime(new Date('2026-02-01T00:00:00Z'));
            await agent.post('/api/v1/container').send({ pageSlug: '/test' }).expect(201);

            const page = await Page.findByPk('/test');
            expect(page?.updatedAt.toISOString()).toBe('2026-02-01T00:00:00.000Z');
        } finally {
            vi.useRealTimers();
        }
    });
});
