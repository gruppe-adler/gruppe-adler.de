import { describe, expect, it } from 'vitest';
import { getSafeReturnTo } from '../src/utils/redirect.js';

const ROOT = 'https://gruppe-adler.de/';

describe('getSafeReturnTo', () => {
    it.each([
        ['/edit/home', 'https://gruppe-adler.de/edit/home'],
        ['/page?x=1#top', 'https://gruppe-adler.de/page?x=1#top'],
        ['https://gruppe-adler.de/foo', 'https://gruppe-adler.de/foo'],
        ['relative', 'https://gruppe-adler.de/relative']
    ])('keeps same-origin target %s', (input, expected) => {
        expect(getSafeReturnTo(input)).toBe(expected);
    });

    it.each([
        'https://evil.example/',
        '//evil.example/path',
        '/\\evil.example/path',
        'https://gruppe-adler.de.evil.example/',
        'http://gruppe-adler.de/',
        'javascript:alert(1)',
        'http://[invalid'
    ])('falls back to the site root for %s', (input) => {
        expect(getSafeReturnTo(input)).toBe(ROOT);
    });

    it.each([undefined, null, 42, ['/a', '/b'], { url: '/a' }])('falls back to the site root for non-string %j', (input) => {
        expect(getSafeReturnTo(input)).toBe(ROOT);
    });
});
