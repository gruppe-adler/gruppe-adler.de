#!/usr/bin/env node
// Uploads the old images chosen on the selection page (galerie-auswahl.json) to the gallery.
// Usage: GALLERY_TOKEN=... node import-gallery.mjs [--dry-run] <galerie-auswahl.json> <image folder> <homepage url>
// Can be run again at any time: images which are already in the gallery are skipped.

import { readFile, realpath, stat } from 'node:fs/promises';
import { extname, join, relative, sep } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { parseArgs } from 'node:util';

const MAX_BYTES = 40 * 1024 * 1024;
const MAX_TRIES = 4;
const MIME_TYPES = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp' };

/** Stops the whole import, because the following images would fail as well */
class FatalError extends Error {}

/** The gallery sorts by date. Images without one go to the end, before everything else in time. */
function createdAt (date) {
    if (!date) return '2000-01-01T12:00:00Z';
    return `${/^\d{4}$/.test(date) ? `${date}-07-01` : date}T12:00:00Z`;
}

async function readImage (folder, file) {
    const path = await realpath(join(folder, file));
    if (relative(folder, path).split(sep)[0] === '..') throw new Error('liegt außerhalb des Bilderordners');

    const type = MIME_TYPES[extname(path).toLowerCase()];
    if (type === undefined) throw new Error('Format wird nicht unterstützt');
    if ((await stat(path)).size > MAX_BYTES) throw new Error('größer als 40 MB');

    return { type, body: await readFile(path) };
}

/** @returns {Promise<boolean>} false, if the image already was in the gallery */
async function upload (baseUrl, token, item, { type, body }) {
    const url = new URL('/api/v1/gallery/image', baseUrl);
    const fields = { title: item.title, author: item.author, size: item.size, createdAt: createdAt(item.date), source: `old-homepage:${item.file}` };
    for (const [key, value] of Object.entries(fields)) url.searchParams.set(key, value);

    for (let attempt = 1; ; attempt++) {
        let problem;
        try {
            const response = await fetch(url, {
                method: 'POST',
                headers: { Authorization: `Bearer ${token}`, 'Content-Type': type },
                body,
                redirect: 'error', // a redirect would lose the image
                signal: AbortSignal.timeout(120_000)
            });
            const text = await response.text();

            if (response.status === 201) return true;
            if (response.status === 200) return false;
            if (response.status === 401) throw new FatalError('Das Token wurde abgelehnt. Ist GALLERY_TOKEN auf dem Server gesetzt und gleich?');
            if (response.status === 404) throw new FatalError('Der Server kennt die Galerie nicht. Stimmt die Adresse, und ist die neue Version installiert?');

            problem = `${response.status} ${text.slice(0, 200)}`;
            if (response.status < 500 && response.status !== 429) throw new Error(problem, { cause: 'rejected' });
        } catch (err) {
            if (err instanceof FatalError || err.cause === 'rejected') throw err;
            problem ??= err.cause?.code ?? err.cause?.message ?? err.message;
        }

        if (attempt === MAX_TRIES) throw new FatalError(`Server antwortet nicht richtig: ${problem}`);
        await sleep(1000 * 2 ** attempt);
    }
}

async function main () {
    const { values, positionals } = parseArgs({ allowPositionals: true, options: { 'dry-run': { type: 'boolean', default: false } } });
    const [selectionPath, folderPath, address] = positionals;
    if (positionals.length !== 3) throw new FatalError('Aufruf: GALLERY_TOKEN=... node import-gallery.mjs [--dry-run] <galerie-auswahl.json> <Bilderordner> <Adresse der Homepage>');

    const baseUrl = new URL(address);
    if (baseUrl.protocol !== 'https:' && !['localhost', '127.0.0.1'].includes(baseUrl.hostname)) {
        throw new FatalError('Die Adresse muss mit https:// beginnen, sonst wird das Token unverschlüsselt übertragen.');
    }

    const dryRun = values['dry-run'];
    const token = process.env.GALLERY_TOKEN ?? '';
    if (!dryRun && token === '') throw new FatalError('GALLERY_TOKEN ist nicht gesetzt.');

    const { version, items } = JSON.parse(await readFile(selectionPath, 'utf-8'));
    if (version !== 1 || !Array.isArray(items)) throw new FatalError(`${selectionPath} ist keine gespeicherte Auswahl.`);
    const folder = await realpath(folderPath);

    const result = { added: 0, skipped: 0, failed: [] };
    const noDate = items.filter(item => !item.date).length;
    console.log(`${items.length} Bilder (${noDate} ohne Jahr) -> ${baseUrl.origin}${dryRun ? ' (Probelauf, es wird nichts hochgeladen)' : ''}`);

    // one after another: keeps their order and the load on the server low
    for (const [i, item] of items.entries()) {
        let status;
        try {
            const image = await readImage(folder, item.file);
            if (dryRun) {
                status = 'ok';
            } else if (await upload(baseUrl, token, item, image)) {
                result.added++;
                status = 'hochgeladen';
            } else {
                result.skipped++;
                status = 'schon vorhanden';
            }
        } catch (err) {
            if (err instanceof FatalError) {
                console.error(`Abgebrochen bei Bild ${i + 1} (${item.file}), danach einfach erneut starten.`);
                throw err;
            }
            result.failed.push(item.file);
            status = `FEHLER: ${err.message}`;
        }
        console.log(`[${i + 1}/${items.length}] ${item.file}: ${status}`);
    }

    if (!dryRun) console.log(`\n${result.added} hochgeladen, ${result.skipped} schon vorhanden, ${result.failed.length} fehlgeschlagen`);
    if (result.failed.length > 0) {
        console.error(`Fehlgeschlagen:\n  ${result.failed.join('\n  ')}`);
        process.exitCode = 1;
    }
}

try {
    await main();
} catch (err) {
    console.error(err instanceof FatalError ? err.message : err);
    process.exitCode = 1;
}
