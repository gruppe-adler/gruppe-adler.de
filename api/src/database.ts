import 'reflect-metadata';
import { fileURLToPath } from 'node:url';
import { Sequelize } from 'sequelize-typescript';
import { Container, GalleryItem, Page } from './models/index.js';

const sequelize = new Sequelize({
    dialect: 'sqlite',
    // DATABASE_STORAGE lets tests use ':memory:'
    storage: process.env.DATABASE_STORAGE ?? fileURLToPath(new URL('../data/database.sqlite', import.meta.url)),
    logging: false
});

sequelize.addModels([Container, GalleryItem, Page]);
void sequelize.sync();

export default sequelize;
