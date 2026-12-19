import 'reflect-metadata';
import { fileURLToPath } from 'node:url';
import { DataType, Sequelize } from 'sequelize-typescript';
import { Container, GalleryItem, Page } from './models/index.js';

const sequelize = new Sequelize({
    dialect: 'sqlite',
    // DATABASE_STORAGE lets tests use ':memory:'
    storage: process.env.DATABASE_STORAGE ?? fileURLToPath(new URL('../data/database.sqlite', import.meta.url)),
    logging: false
});

sequelize.addModels([Container, GalleryItem, Page]);

/** sync() only creates missing tables, so columns added to an existing table later have to be added here */
export async function setupDatabase (): Promise<void> {
    const queryInterface = sequelize.getQueryInterface();
    const table = GalleryItem.getTableName();

    if (await queryInterface.tableExists(table) && !('source' in await queryInterface.describeTable(table))) {
        await queryInterface.addColumn(table, 'source', { type: DataType.TEXT, allowNull: true });
        // SQLite can't add a unique column, but it can add a unique index
        await queryInterface.addIndex(table, ['source'], { unique: true, name: 'gallery_items_source' });
    }

    await sequelize.sync();
}

/** Resolves as soon as all tables exist. Everything which uses the database on startup has to wait for it. */
export const databaseReady = setupDatabase();

export default sequelize;
