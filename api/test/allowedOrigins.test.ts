import { expect, it } from 'vitest';
import { ALLOWED_ORIGINS } from '../src/utils/allowedOrigins.js';

it.each([
    ['https://gruppe-adler.de', true],
    ['https://www.gruppe-adler.de', true],
    ['http://localhost:8080', true],
    ['http://127.0.0.1', true],
    ['https://evilgruppe-adler.de', false],
    ['https://gruppe-adler.de.evil.com', false],
    ['https://gruppe-adlerxde', false],
    ['http://gruppe-adler.de', false],
    ['https://evil-localhost:8080', false],
    ['http://127a0b0c1', false]
])('%s is allowed: %s', (origin, allowed) => {
    expect(ALLOWED_ORIGINS.some(regex => regex.test(origin))).toBe(allowed);
});
