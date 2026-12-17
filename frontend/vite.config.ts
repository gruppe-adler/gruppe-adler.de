import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue2';

export default defineConfig({
    plugins: [vue()],
    resolve: {
        alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) }
    },
    css: {
        preprocessorOptions: {
            scss: {
                // existing styles still use @import and global functions; migrate to @use separately
                silenceDeprecations: ['import', 'global-builtin', 'color-functions']
            }
        }
    },
    server: {
        port: 8080
    }
});
