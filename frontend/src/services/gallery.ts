import { API_URI, API_URL } from '.';
import { headingToID } from './headingToID';
import { fetchJSON } from './utils';
import ResponseError from './utils/ResponseError';

export type GallerySize = 'full' | 'half' | 'third';

export interface GalleryItem {
    id: number;
    image: string;
    width: number;
    height: number;
    /** only set for videos */
    youtubeId: string | null;
    title: string;
    author: string;
    size: GallerySize;
    createdAt: string;
}

export const GALLERY_PATH = '/ueber-uns/eindruecke';
export const GALLERY_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

/** Widths of the stored variants, see GalleryImageService of the API */
const IMAGE_WIDTHS = [480, 960, 1920];

export function imageUrl (item: GalleryItem, width: number = 1920): string {
    return `${API_URI}/uploads/gallery/${item.image}-${width}.webp`;
}

export function imageSrcset (item: GalleryItem): string {
    // images are never enlarged, so variants can be narrower than their name says
    return IMAGE_WIDTHS.map(width => `${imageUrl(item, width)} ${Math.min(width, item.width)}w`).join(', ');
}

/** Link to the original video or the largest version of the image */
export function sourceUrl (item: GalleryItem): string {
    if (item.youtubeId !== null) return `https://youtu.be/${item.youtubeId}`;

    return new URL(imageUrl(item), window.location.origin).href;
}

export const MONTHS = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];

export interface GalleryMonth {
    /** null, if no month of the year is known */
    heading: string | null;
    items: GalleryItem[];
}

export interface GalleryYear {
    heading: string;
    months: GalleryMonth[];
}

/** ID of the month's section on the page, the year is needed because every year has the same months */
export function monthID (year: GalleryYear, month: GalleryMonth): string {
    return headingToID(`${year.heading} ${month.heading}`);
}

/** The import script uses this year for images without a known date, see import-gallery.mjs */
const YEAR_WITHOUT_DATE = 2000;

/** null for images without a known date */
export function yearOf (item: GalleryItem): number | null {
    const year = new Date(item.createdAt).getFullYear();
    return year === YEAR_WITHOUT_DATE ? null : year;
}

/** From 1 to 12, or null if only the year or not even that is known. The API stores those as the 1st of July at noon. */
export function monthOf (item: GalleryItem): number | null {
    const date = new Date(item.createdAt);
    if (yearOf(item) === null || date.toISOString().endsWith('-07-01T12:00:00.000Z')) return null;
    return date.getMonth() + 1;
}

/** Groups the items by year and month and keeps their order, but items without a known month are the last ones of their year */
export function groupByYear (items: GalleryItem[]): GalleryYear[] {
    const years = new Map<string, Map<number | null, GalleryItem[]>>();

    for (const item of items) {
        const heading = `${yearOf(item) ?? 'Ohne Datum'}`;
        const months = years.get(heading) ?? new Map<number | null, GalleryItem[]>();
        years.set(heading, months);
        const month = monthOf(item);
        months.set(month, [...months.get(month) ?? [], item]);
    }

    return Array.from(years, ([heading, months]) => {
        const known = Array.from(months).filter(([month]) => month !== null);
        const unknown = months.get(null);

        return {
            heading,
            months: [
                ...known.map(([month, monthItems]) => ({ heading: MONTHS[Number(month) - 1], items: monthItems })),
                ...unknown === undefined ? [] : [{ heading: known.length > 0 ? 'Ohne Monat' : null, items: unknown }]
            ]
        };
    });
}

export async function loadGallery (): Promise<GalleryItem[]> {
    return await fetchJSON<GalleryItem[]>(`${API_URL}/gallery`);
}

export async function uploadGalleryImage (file: File): Promise<GalleryItem> {
    return await fetchJSON<GalleryItem>(`${API_URL}/gallery/image`, { method: 'POST', headers: { 'Content-Type': file.type }, body: file });
}

export async function addGalleryVideo (url: string): Promise<GalleryItem> {
    return await fetchJSON<GalleryItem>(`${API_URL}/gallery/video`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ url }) });
}

/** `year: null` removes the date, and the month is only allowed together with a year */
export type GalleryItemUpdate = Partial<Pick<GalleryItem, 'title' | 'author' | 'size'>> & { year?: number | null; month?: number | null };

export async function updateGalleryItem (id: number, values: GalleryItemUpdate): Promise<GalleryItem> {
    return await fetchJSON<GalleryItem>(`${API_URL}/gallery/${id}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(values) });
}

export async function deleteGalleryItem (id: number): Promise<void> {
    const response = await fetch(`${API_URL}/gallery/${id}`, { method: 'DELETE', credentials: 'include' });

    if (!response.ok) throw new ResponseError(response);
}

/** German message for a failed request, uses the reason given by the API if there is one */
export async function errorMessage (err: unknown): Promise<string> {
    if (!(err instanceof Error) || !ResponseError.is(err)) return 'Server nicht erreichbar.';

    const { response } = err;
    if (response.status === 401) return 'Du bist nicht (mehr) angemeldet.';
    if (response.status === 413) return 'Datei ist zu groß (max. 40 MB).';

    const body = await response.json().catch(() => null) as { error?: string } | null;
    return body?.error ?? `${response.status} - ${response.statusText}`;
}
