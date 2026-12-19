import { Router } from 'express';
import bodyParser from 'body-parser';
import { param, body, matchedData } from 'express-validator';
import { wrapAsync, globalErrorHandler, return422 } from '../../utils/express.js';
import { GalleryItem } from '../../models/index.js';
import { GALLERY_SIZES } from '../../models/galleryItem.model.js';
import { saveGalleryImage, removeGalleryImage } from '../../utils/GalleryImageService.js';
import { fetchYoutubeVideo, parseYoutubeId } from '../../utils/youtube.js';
import ResponseError from '../../utils/ResponseError.js';
import { requireAuth } from './auth.router.js';

type VideoFields = Pick<GalleryItem, 'youtubeId' | 'title' | 'author'>;

async function createItem (imageBuffer: Buffer, fields: Partial<VideoFields> = {}): Promise<GalleryItem> {
    const storedImage = await saveGalleryImage(imageBuffer);

    try {
        // reload, because defaults like null are missing on freshly created instances
        return await (await GalleryItem.create({ ...fields, ...storedImage })).reload();
    } catch (err) {
        await removeGalleryImage(storedImage.image);
        throw err;
    }
}

async function findItem (id: number): Promise<GalleryItem> {
    const item = await GalleryItem.findByPk(id);

    if (item === null) throw new ResponseError(404, `Gallery item with id '${id}' not found.`);

    return item;
}

const galleryRouter = Router();

galleryRouter.get('/', wrapAsync(async (req, res) => {
    const items = await GalleryItem.findAll({ order: [['createdAt', 'DESC'], ['id', 'DESC']] });

    res.header('Cache-Control', 'no-cache');
    res.json(items);
}));

galleryRouter.post('/image', [
    requireAuth, // before the body parser, so nobody else can send large bodies
    bodyParser.raw({ type: 'image/*', limit: '40mb' })
], wrapAsync(async (req, res) => {
    if (!Buffer.isBuffer(req.body)) throw new ResponseError(415, 'Es wurde kein Bild gesendet.');

    // only the username, because the name could be a real name and the gallery is public
    const author = req.session.user?.username ?? '';

    res.status(201).json(await createItem(req.body, { author }));
}));

galleryRouter.post('/video', [
    requireAuth,
    body('url').isString(),
    return422
], wrapAsync(async (req, res) => {
    const { url } = matchedData<{ url: string }>(req);

    const youtubeId = parseYoutubeId(url);
    if (youtubeId === null) throw new ResponseError(422, 'Das ist kein Link zu einem YouTube Video.');

    const { thumbnail, title, author } = await fetchYoutubeVideo(youtubeId);

    res.status(201).json(await createItem(thumbnail, { youtubeId, title, author }));
}));

galleryRouter.put('/:id', [
    requireAuth,
    param('id').isInt().toInt(),
    body('title').optional().isString().trim().isLength({ max: 200 }),
    body('author').optional().isString().trim().isLength({ max: 200 }),
    body('size').optional().isIn(GALLERY_SIZES),
    return422
], wrapAsync(async (req, res) => {
    const { id, ...updateData } = matchedData<Partial<Pick<GalleryItem, 'title' | 'author' | 'size'>> & Pick<GalleryItem, 'id'>>(req);

    const item = await findItem(id);

    res.json(await item.update(updateData));
}));

galleryRouter.delete('/:id', [
    requireAuth,
    param('id').isInt().toInt(),
    return422
], wrapAsync(async (req, res) => {
    const { id } = matchedData<{ id: number }>(req);

    const item = await findItem(id);

    await item.destroy();
    await removeGalleryImage(item.image);

    res.end();
}));

galleryRouter.use(globalErrorHandler);

export default galleryRouter;
