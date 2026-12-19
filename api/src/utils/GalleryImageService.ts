import { randomUUID } from 'node:crypto';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import sharp from 'sharp';
import ResponseError from './ResponseError.js';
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

        return await Promise.all(GALLERY_IMAGE_WIDTHS.map(async width => {
            const { data, info } = await input.clone()
                .autoOrient()
                .resize({ width, withoutEnlargement: true })
                .webp({ quality: 82 })
                .toBuffer({ resolveWithObject: true });

            return { data, width: info.width, height: info.height };
        }));
    } catch (err) {
        console.warn('Rejected gallery image', err);
        throw new ResponseError(415, 'Datei ist kein lesbares JPEG-, PNG- oder WebP-Bild.');
    }
}

export async function removeGalleryImage (image: string): Promise<void> {
    await Promise.all(GALLERY_IMAGE_WIDTHS.map(async width => { await rm(variantPath(image, width), { force: true }); }));
}

export async function saveGalleryImage (buffer: Buffer): Promise<StoredImage> {
    const variants = await createVariants(buffer);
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
