import { join } from 'path';
import { fileURLToPath } from 'node:url';
import { existsSync } from 'fs';

import express, { type Request, type Response, type NextFunction } from 'express';

import bodyParser from 'body-parser';
import morgan from 'morgan';
import cors from 'cors';
import compression from 'compression';
import session from 'express-session';

import v1Router from './v1/index.js';

import { databaseReady } from './database.js';
import { getSitemap } from './utils/sitemap.js';
import { wrapAsync } from './utils/express.js';
import { Page } from './models/index.js';
import { requireEnv } from './utils/env.js';
import { APP_PAGES } from './utils/appPages.js';
import { getCacheControl } from './utils/cacheControl.js';
import { ALLOWED_ORIGINS } from './utils/allowedOrigins.js';
import { serveUploads } from './utils/serveUploads.js';

// eslint-disable-next-line @typescript-eslint/naming-convention -- mirrors the CommonJS global
const __dirname = fileURLToPath(new URL('.', import.meta.url));

const sessionSecret = requireEnv('SESSION_SECRET');

const app = express();

// Behind a TLS-terminating reverse proxy (nginx/traefik) the connection to this
// container is plain HTTP. Trust the first hop's X-Forwarded-* headers so that
// req.secure is true and express-session will emit `secure` cookies.
app.set('trust proxy', 1);

// cors
app.use(cors({
    credentials: true,
    origin: ALLOWED_ORIGINS
}));

// sessions
app.use(
    session({
        secret: sessionSecret,
        resave: false,
        saveUninitialized: false,
        cookie: {
            secure: process.env.NODE_ENV === 'production',
            httpOnly: true,
            sameSite: 'lax', // not strict, because the callback of the login comes from Keycloak
            maxAge: 24 * 60 * 60 * 1000 // 1 day
        }
    })
);

// body parser
app.use(bodyParser.json());

// logger
app.use(morgan('short'));

// gzip
app.use(compression());

// api
app.use('/api/v1', v1Router);

// file names are random and files never change
app.use('/uploads/gallery', serveUploads(join(__dirname, '../data/uploads/gallery'), { maxAge: '1y', immutable: true }));
app.use('/uploads', serveUploads(join(__dirname, '../data/uploads')));

app.get('/sitemap.xml', wrapAsync(async (req, res) => {
    res.header('Content-Type', 'application/xml');
    res.header('Content-Encoding', 'gzip');

    try {
        const sitemap = await getSitemap();
        res.send(sitemap);
    } catch (err) {
        console.error(err);
        res.status(500).end();
    }
}));

// frontend
const frontendDir = join(__dirname, '../frontend');
if (existsSync(frontendDir)) {
    app.use(
        '/',
        express.static(frontendDir, {
            setHeaders: (res: Response, path: string) => {
                res.header('Cache-Control', getCacheControl(frontendDir, path));
            }
        })
    );

    let pages: string[] = [];
    const cachePages = async (): Promise<void> => {
        const newPages = await Page.findAll({ attributes: ['slug'] }) as Array<Pick<Page, 'slug'>>;

        pages = [...newPages.map(p => p.slug), ...APP_PAGES];
    };

    Page.addHook('afterCreate', cachePages);
    Page.addHook('afterDestroy', cachePages);
    void databaseReady.then(cachePages);
    app.get('/{*path}', (req: Request, res: Response, next: NextFunction) => {
        if (!req.accepts('application/html')) {
            next();
            return;
        }

        const page = req.path;

        if (pages.length > 0 && !pages.includes(page)) {
            res.status(404);
        }

        res.header('Cache-Control', 'no-store');
        res.sendFile(join(frontendDir, 'index.html'));
    });
}

const {
    PORT = '80'
} = process.env;

const port = Number.parseInt(PORT, 10);

void databaseReady.then(() => {
    app.listen(port, () => {
        console.log(`
        Server listening on http://localhost:${port}
    `);
    });
});
