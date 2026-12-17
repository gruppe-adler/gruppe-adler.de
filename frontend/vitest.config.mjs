import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

export default defineConfig({
    resolve: {
        alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) }
    },
    test: {
        include: ['tests/unit/**/*.spec.ts'],
        env: { TZ: 'UTC' },
        restoreMocks: true,
        unstubGlobals: true
    }
});
