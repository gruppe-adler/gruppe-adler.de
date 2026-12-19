import { defineConfig } from 'vitest/config';

export default defineConfig({
    test: {
        include: ['test/**/*.test.ts'],
        setupFiles: ['test/setup.ts'],
        env: {
            DATABASE_STORAGE: ':memory:',
            SESSION_SECRET: 'test-secret',
            TZ: 'UTC'
        },
        restoreMocks: true
    }
});
