import { createHash, timingSafeEqual } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { requireAuth } from '../v1/routes/auth.router.js';

const MIN_LENGTH = 32;

const sha256 = (value: string): Buffer => createHash('sha256').update(value).digest();

function isValidToken (token: string): boolean {
    const expected = process.env.GALLERY_TOKEN ?? '';

    // a missing or short token disables this way of authentication
    if (expected.length < MIN_LENGTH) return false;

    // hashes have the same length, which timingSafeEqual requires
    return timingSafeEqual(sha256(token), sha256(expected));
}

/**
 * Accepts logged in users and programs (import script, Discord bot) which send the GALLERY_TOKEN.
 * Only meant for adding items: changing and deleting them requires a login.
 */
export function requireAuthOrToken (req: Request, res: Response, next: NextFunction): void {
    const [scheme, token = ''] = (req.get('Authorization') ?? '').split(' ');

    if (scheme.toLowerCase() !== 'bearer') {
        requireAuth(req, res, next);
        return;
    }

    if (!isValidToken(token)) {
        res.status(401).json({ error: 'Invalid token' });
        return;
    }

    next();
}
