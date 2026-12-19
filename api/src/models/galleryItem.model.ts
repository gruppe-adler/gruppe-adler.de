import {
    Table,
    Column,
    Model,
    DataType,
    Default,
    PrimaryKey,
    AutoIncrement,
    AllowNull
} from 'sequelize-typescript';

export const GALLERY_SIZES = ['full', 'half', 'third'] as const;
export type GallerySize = typeof GALLERY_SIZES[number];

// not paranoid: deleting an item also deletes its files, so there is nothing to restore
@Table
export default class GalleryItem extends Model {
    @PrimaryKey
    @AutoIncrement
    @Column(DataType.INTEGER)
    public id: number;

    /** Base name of the files in uploads/gallery, see GalleryImageService. For videos this is the thumbnail. */
    @AllowNull(false)
    @Column(DataType.TEXT)
    public image: string;

    /** Dimensions of the largest stored variant */
    @AllowNull(false)
    @Column(DataType.INTEGER)
    public width: number;

    @AllowNull(false)
    @Column(DataType.INTEGER)
    public height: number;

    /** Only set for videos */
    @Default(null)
    @AllowNull
    @Column(DataType.TEXT)
    public youtubeId: string | null;

    @Default('')
    @Column(DataType.TEXT)
    public title: string;

    @Default('')
    @Column(DataType.TEXT)
    public author: string;

    @Default('half')
    @Column(DataType.TEXT)
    public size: GallerySize;

    declare public createdAt: Date;
}
