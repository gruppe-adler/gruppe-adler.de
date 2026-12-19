import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, expect, it } from 'vitest';
import express from 'express';
import session from 'express-session';
import request from 'supertest';
import uploadRouter from '../src/v1/routes/upload.router.js';
import { serveUploads } from '../src/utils/serveUploads.js';

let dir: string;
beforeAll(() => { dir = mkdtempSync(join(tmpdir(), 'uploads-test-')); });
afterAll(() => { rmSync(dir, { recursive: true, force: true }); });

it('serves uploaded files in a sandbox', async () => {
    writeFileSync(join(dir, 'a.svg'), '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');
    const app = express().use('/uploads', serveUploads(dir, { maxAge: '1y', immutable: true }));

    const { headers } = await request(app).get('/uploads/a.svg').expect(200);

    expect(headers['content-type']).toBe('image/svg+xml');
    expect(headers['content-security-policy']).toMatch(/^default-src 'none';.*; sandbox$/);
    expect(headers['x-content-type-options']).toBe('nosniff');
    expect(headers['cache-control']).toBe('public, max-age=31536000, immutable');
});

it('rejects uploads without a login before reading them', async () => {
    const app = express();
    app.use(session({ secret: 'test-secret', resave: false, saveUninitialized: false }));
    app.use('/upload', uploadRouter);

    // would be a 413, if the body was read first
    await request(app).post('/upload').type('image/png').send(Buffer.alloc(21 * 1024 * 1024)).expect(401);
});
