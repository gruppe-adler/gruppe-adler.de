import { describe, expect, it, vi } from 'vitest';
import express from 'express';
import bodyParser from 'body-parser';
import request from 'supertest';
import { body } from 'express-validator';
import { globalErrorHandler, return422, wrapAsync } from '../src/utils/express.js';
import ResponseError from '../src/utils/ResponseError.js';

function appWithHandler (handler: Parameters<typeof wrapAsync>[0]): express.Express {
    const app = express();
    app.get('/', wrapAsync(handler));
    app.use(globalErrorHandler);
    return app;
}

describe('wrapAsync + globalErrorHandler', () => {
    it('passes through successful responses', async () => {
        const app = appWithHandler(async (req, res) => { res.json({ ok: true }); });

        await request(app).get('/').expect(200, { ok: true });
    });

    it('turns a ResponseError into its status and message', async () => {
        const app = appWithHandler(async () => { throw new ResponseError(404, 'Not here'); });

        await request(app).get('/').expect(404, { error: 'Not here' });
    });

    it('sends an empty body for a ResponseError without message', async () => {
        const app = appWithHandler(async () => { throw new ResponseError(415); });

        const res = await request(app).get('/').expect(415);
        expect(res.text).toBe('');
    });

    it('hides unexpected errors behind a 500 and logs them', async () => {
        const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
        const app = appWithHandler(async () => { throw new Error('database exploded'); });

        const res = await request(app).get('/').expect(500);

        expect(res.text).toBe('');
        expect(consoleError).toHaveBeenCalledWith(expect.objectContaining({ message: 'database exploded' }));
    });
});

describe('return422', () => {
    const app = express();
    app.use(bodyParser.json());
    app.post('/', [body('count').isInt(), return422], (req: express.Request, res: express.Response) => { res.json({ ok: true }); });

    it('calls the next handler when validation passes', async () => {
        await request(app).post('/').send({ count: 3 }).expect(200, { ok: true });
    });

    it('responds 422 with the validation errors', async () => {
        const res = await request(app).post('/').send({ count: 'three' }).expect(422);

        expect(res.body.errors).toHaveLength(1);
        expect(res.body.errors[0]).toMatchObject({ path: 'count', value: 'three' });
    });
});
