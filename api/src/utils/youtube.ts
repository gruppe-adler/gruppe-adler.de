import ResponseError from './ResponseError.js';

const ID_REGEX = /^[\w-]{11}$/;
const TIMEOUT = 10_000;

/** @returns the video id or null, if the given string is not a link to a YouTube video */
export function parseYoutubeId (input: string): string | null {
    const trimmed = input.trim();

    let url: URL;
    try {
        url = new URL(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`);
    } catch {
        return null;
    }

    const host = url.hostname.replace(/^(?:www|m|music)\./, '');
    const [first, second] = url.pathname.split('/').filter(s => s.length > 0);

    let id: string | null | undefined;
    if (host === 'youtu.be') {
        id = first;
    } else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
        id = ['shorts', 'live', 'embed'].includes(first) ? second : url.searchParams.get('v');
    }

    return id && ID_REGEX.test(id) ? id : null;
}

async function fetchYoutube (url: string): Promise<Response> {
    try {
        return await fetch(url, { signal: AbortSignal.timeout(TIMEOUT) });
    } catch (err) {
        console.error(err);
        throw new ResponseError(502, 'YouTube ist gerade nicht erreichbar.');
    }
}

export async function fetchYoutubeVideo (id: string): Promise<{ title: string, author: string, thumbnail: Buffer }> {
    const watchUrl = encodeURIComponent(`https://www.youtube.com/watch?v=${id}`);
    const response = await fetchYoutube(`https://www.youtube.com/oembed?format=json&url=${watchUrl}`);

    if (response.status >= 500 || response.status === 429) {
        throw new ResponseError(502, 'YouTube ist gerade nicht erreichbar.');
    }
    if (!response.ok) {
        throw new ResponseError(422, 'Video existiert nicht, ist privat oder darf nicht eingebettet werden.');
    }

    const { title = '', author_name: author = '' } = await response.json() as { title?: string, author_name?: string };

    // not every video has a thumbnail in the highest resolution
    for (const name of ['maxresdefault', 'hqdefault']) {
        // eslint-disable-next-line no-await-in-loop -- the second one is only a fallback
        const image = await fetchYoutube(`https://i.ytimg.com/vi/${id}/${name}.jpg`);
        // eslint-disable-next-line no-await-in-loop -- see above
        if (image.ok) return { title, author, thumbnail: Buffer.from(await image.arrayBuffer()) };
    }

    throw new ResponseError(502, 'Vorschaubild konnte nicht von YouTube geladen werden.');
}
