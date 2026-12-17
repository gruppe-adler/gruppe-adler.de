import { describe, expect, it } from 'vitest';
import { join } from 'node:path';
import { getCacheControl } from '../src/utils/cacheControl.js';

// a directory with dots, like the checkout path gruppe-adler.de
const DIR = '/srv/gruppe-adler.de/frontend';

describe('getCacheControl', () => {
    it.each([
        ['index.html', 'no-store'],
        ['nested/page.HTML', 'no-store'],
        ['assets/index-CZ-yZfAt.js', 'public, max-age=31536000, immutable'],
        ['assets/Oswald.latin-Bv5cw-8F.woff2', 'public, max-age=31536000, immutable'],
        ['favicon.ico', 'public, max-age=2678400'],
        ['manifest.json', 'public, max-age=2678400'],
        ['img/icons/favicon.svg', 'public, max-age=2678400'],
        ['img/assets/photo.jpg', 'public, max-age=2678400']
    ])('%s -> %s', (file, expected) => {
        expect(getCacheControl(DIR, join(DIR, file))).toBe(expected);
    });
});
