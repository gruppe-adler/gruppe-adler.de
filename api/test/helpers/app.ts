import express, { type Express } from 'express';
import session from 'express-session';
import bodyParser from 'body-parser';

import type { SessionData } from 'express-session';
import pageRouter from '../../src/v1/routes/page.router.js';
import containerRouter from '../../src/v1/routes/container.router.js';
import galleryRouter from '../../src/v1/routes/gallery.router.js';
import authRouter from '../../src/v1/routes/auth.router.js';
import { globalErrorHandler } from '../../src/utils/express.js';

export const TEST_USER: NonNullable<SessionData['user']> = {
    sub: 'test-user',
    name: 'Test User',
    username: 'testuser',
    roles: ['homepage-editor']
};

/**
 * The API routers with the same session/body setup as src/index.ts, plus a
 * test-only route that logs the agent in without going through Keycloak.
 * (src/index.ts itself starts listening on import, so it is not reused here.)
 */
export function createTestApp (): Express {
    const app = express();

    app.use(session({ secret: 'test-secret', resave: false, saveUninitialized: false }));
    app.use(bodyParser.json());

    app.post('/test/login', (req, res) => {
        req.session.user = TEST_USER;
        res.end();
    });

    app.use('/api/v1/page', pageRouter);
    app.use('/api/v1/container', containerRouter);
    app.use('/api/v1/gallery', galleryRouter);
    app.use('/api/v1/auth', authRouter);
    app.use(globalErrorHandler);

    return app;
}
