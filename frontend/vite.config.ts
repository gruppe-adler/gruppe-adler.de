import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';

export default defineConfig({
    plugins: [
        vue({
            template: {
                compilerOptions: { isCustomElement: tag => tag === 'grad-navbar' }
            }
        })
    ],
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
