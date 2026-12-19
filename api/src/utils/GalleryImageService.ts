import { randomUUID } from 'node:crypto';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import sharp from 'sharp';
import ResponseError from './ResponseError.js';
import { createQueue } from './oneAtATime.js';
import { UploadService } from './UploadService.js';

export interface StoredImage {
    image: string
    width: number
    height: number
}

/** Widths of the stored variants, the frontend builds its srcset from the same list */
export const GALLERY_IMAGE_WIDTHS = [480, 960, 1920] as const;

/** Formats as detected by sharp. Deliberately without SVG, which can contain scripts */
const ALLOWED_FORMATS = ['jpeg', 'png', 'webp'];

const MAX_PIXELS = 100_000_000;

// The format is only known after a decoder has read the file, so turn off all the others (SVG, TIFF, ...)
sharp.block({ operation: ['VipsForeignLoad'] });
sharp.unblock({ operation: ['VipsForeignLoadJpeg', 'VipsForeignLoadPng', 'VipsForeignLoadWebp'] });

/** A single large image needs several hundred MB of memory, so never process more than one */
const oneAtATime = createQueue();

function galleryDir (): string {
    return join(UploadService.UPLOADS_BASE_PATH, 'gallery');
}

function variantPath (image: string, width: number): string {
    return join(galleryDir(), `${image}-${width}.webp`);
}

/** Re-encodes the image as WebP in all widths. This also drops metadata like GPS coordinates */
async function createVariants (buffer: Buffer): Promise<Array<{ data: Buffer, width: number, height: number }>> {
    try {
        const input = sharp(buffer, { limitInputPixels: MAX_PIXELS });

        const { format } = await input.metadata();
        if (!ALLOWED_FORMATS.includes(format)) throw new Error(`Format '${format}' is not allowed`);

        const variants = [];
        for (const width of GALLERY_IMAGE_WIDTHS) {
            // eslint-disable-next-line no-await-in-loop -- in parallel, every variant would need the memory for the whole image
            const { data, info } = await input.clone()
                .autoOrient()
                .resize({ width, withoutEnlargement: true })
                .webp({ quality: 82 })
                .toBuffer({ resolveWithObject: true });

            variants.push({ data, width: info.width, height: info.height });
        }
        return variants;
    } catch (err) {
        console.warn('Rejected gallery image', err);
        throw new ResponseError(415, 'Datei ist kein lesbares JPEG-, PNG- oder WebP-Bild.');
    }
}

export async function removeGalleryImage (image: string): Promise<void> {
    await Promise.all(GALLERY_IMAGE_WIDTHS.map(async width => { await rm(variantPath(image, width), { force: true }); }));
}

export async function saveGalleryImage (buffer: Buffer): Promise<StoredImage> {
    const variants = await oneAtATime(async () => await createVariants(buffer));
    const image = randomUUID();

    await mkdir(galleryDir(), { recursive: true });

    try {
        await Promise.all(variants.map(async ({ data }, i) => { await writeFile(variantPath(image, GALLERY_IMAGE_WIDTHS[i]), data); }));
    } catch (err) {
        await removeGalleryImage(image);
        throw err;
    }

    const { width, height } = variants[variants.length - 1];
    return { image, width, height };
}
