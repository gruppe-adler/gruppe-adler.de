import { vi } from 'vitest';

// config/config.json is not checked in, so every test gets a fixed config instead.
vi.mock('../src/utils/config.js', () => ({
    config: {
        keycloak: {
            issuer: 'https://sso.example.com/realms/test',
            clientId: 'homepage',
            clientSecret: 'secret',
            requiredRole: 'homepage-editor'
        },
        publicUrl: 'https://gruppe-adler.de'
    }
}));
