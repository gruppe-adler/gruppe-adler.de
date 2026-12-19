import { expect, it } from 'vitest';
import { gunzipSync } from 'node:zlib';
import { getSitemap } from '../src/utils/sitemap.js';

// the tables don't exist yet when the sitemap module is loaded
it('creates the sitemap with an empty database', async () => {
    expect(gunzipSync(await getSitemap()).toString()).toContain('<loc>https://gruppe-adler.de/</loc>');
});
