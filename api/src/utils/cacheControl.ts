import { extname, relative, sep } from 'node:path';

const ONE_YEAR = 'public, max-age=31536000, immutable';
const ONE_MONTH = 'public, max-age=2678400';
const NO_STORE = 'no-store';

/**
 * Cache-Control for a file of the built frontend in `frontendDir`:
 * - HTML is never cached, so new deployments are picked up at once
 * - Vite puts every content-hashed file into assets/, so those never change
 * - everything else (public/: favicon, images, manifest, ...) is cached for a month
 */
export function getCacheControl (frontendDir: string, filePath: string): string {
    if (extname(filePath).toLowerCase() === '.html') return NO_STORE;

    const [topLevelDir] = relative(frontendDir, filePath).split(sep);

    return topLevelDir === 'assets' ? ONE_YEAR : ONE_MONTH;
}
