import { beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import * as oidc from 'openid-client';
import { createTestApp, TEST_USER } from './helpers/app.js';

vi.mock('openid-client', async (importOriginal) => ({
    ...await importOriginal<typeof oidc>(),
    discovery: vi.fn(async () => ({})),
    buildAuthorizationUrl: vi.fn(() => new URL('https://sso.example.com/auth')),
    authorizationCodeGrant: vi.fn()
}));

const buildAuthorizationUrl = vi.mocked(oidc.buildAuthorizationUrl);
const authorizationCodeGrant = vi.mocked(oidc.authorizationCodeGrant);

function grantWithClaims (claims: Record<string, unknown> | undefined): void {
    authorizationCodeGrant.mockResolvedValue({ claims: () => claims } as any);
}

/** Runs /login with a fresh agent and returns it, so the session carries the OIDC state */
async function startLogin (returnTo?: string): Promise<{ agent: ReturnType<typeof request.agent>, location: string }> {
    const agent = request.agent(createTestApp());
    const query = returnTo === undefined ? '' : `?returnTo=${encodeURIComponent(returnTo)}`;
    const res = await agent.get(`/api/v1/auth/login${query}`).expect(302);
    return { agent, location: res.headers.location };
}

describe('auth', () => {
    beforeEach(() => {
        buildAuthorizationUrl.mockClear();
        authorizationCodeGrant.mockReset();
    });

    describe('GET /me', () => {
        it('is 401 without a session', async () => {
            await request(createTestApp()).get('/api/v1/auth/me').expect(401, { authenticated: false });
        });

        it('returns the session user', async () => {
            const agent = request.agent(createTestApp());
            await agent.post('/test/login').expect(200);

            await agent.get('/api/v1/auth/me').expect(200, { authenticated: true, user: TEST_USER });
        });
    });

    describe('GET /login', () => {
        it('redirects to the identity provider with PKCE and the callback URL', async () => {
            const { location } = await startLogin();

            expect(location).toBe('https://sso.example.com/auth');
            expect(buildAuthorizationUrl).toHaveBeenCalledWith({}, expect.objectContaining({
                redirect_uri: 'https://gruppe-adler.de/api/v1/auth/callback',
                response_type: 'code',
                code_challenge_method: 'S256',
                state: expect.any(String),
                nonce: expect.any(String),
                code_challenge: expect.any(String)
            }));
        });
    });

    describe('GET /callback', () => {
        it('is 400 without a login in progress', async () => {
            await request(createTestApp()).get('/api/v1/auth/callback?code=abc').expect(400);
            expect(authorizationCodeGrant).not.toHaveBeenCalled();
        });

        it('checks state, nonce and PKCE verifier from the session', async () => {
            grantWithClaims({ sub: '1', realm_access: { roles: ['homepage-editor'] } });
            const { agent } = await startLogin();
            const { state, nonce } = buildAuthorizationUrl.mock.calls[0][1] as Record<string, string>;

            await agent.get('/api/v1/auth/callback?code=abc&state=xyz').expect(302);

            const [, currentUrl, checks] = authorizationCodeGrant.mock.calls[0];
            expect((currentUrl as URL).href).toBe('https://gruppe-adler.de/api/v1/auth/callback?code=abc&state=xyz');
            expect(checks).toEqual({
                expectedState: state,
                expectedNonce: nonce,
                pkceCodeVerifier: expect.any(String)
            });
        });

        it('logs in a user with the realm role and redirects to returnTo', async () => {
            grantWithClaims({ sub: '1', name: 'Adler', realm_access: { roles: ['homepage-editor', 'other'] } });
            const { agent } = await startLogin('/edit/home');

            await agent.get('/api/v1/auth/callback?code=abc').expect(302).expect('Location', 'https://gruppe-adler.de/edit/home');

            const me = await agent.get('/api/v1/auth/me').expect(200);
            expect(me.body.user).toEqual({ sub: '1', name: 'Adler', roles: ['homepage-editor', 'other'] });
        });

        it('accepts the role as a client role and falls back to preferred_username', async () => {
            grantWithClaims({ sub: '1', preferred_username: 'adler', resource_access: { homepage: { roles: ['homepage-editor'] } } });
            const { agent } = await startLogin();

            await agent.get('/api/v1/auth/callback?code=abc').expect(302).expect('Location', 'https://gruppe-adler.de/');

            const me = await agent.get('/api/v1/auth/me').expect(200);
            expect(me.body.user).toMatchObject({ name: 'adler', username: 'adler', roles: ['homepage-editor'] });
        });

        it('never redirects to a foreign returnTo', async () => {
            grantWithClaims({ sub: '1', realm_access: { roles: ['homepage-editor'] } });
            const { agent } = await startLogin('https://evil.example/');

            await agent.get('/api/v1/auth/callback?code=abc').expect(302).expect('Location', 'https://gruppe-adler.de/');
        });

        it('is 403 without the required role', async () => {
            grantWithClaims({ sub: '1', realm_access: { roles: ['member'] }, resource_access: { other: { roles: ['homepage-editor'] } } });
            const { agent } = await startLogin();

            await agent.get('/api/v1/auth/callback?code=abc').expect(403);
            await agent.get('/api/v1/auth/me').expect(401);
        });

        it('is 401 without a subject claim', async () => {
            grantWithClaims({ realm_access: { roles: ['homepage-editor'] } });
            const { agent } = await startLogin();

            await agent.get('/api/v1/auth/callback?code=abc').expect(401);
            await agent.get('/api/v1/auth/me').expect(401);
        });

        it('cannot be replayed', async () => {
            grantWithClaims({ sub: '1', realm_access: { roles: ['member'] } });
            const { agent } = await startLogin();

            await agent.get('/api/v1/auth/callback?code=abc').expect(403);
            await agent.get('/api/v1/auth/callback?code=abc').expect(400);
        });
    });

    describe('GET /logout', () => {
        it('ends the session and redirects to the site', async () => {
            const agent = request.agent(createTestApp());
            await agent.post('/test/login');

            await agent.get('/api/v1/auth/logout').expect(302).expect('Location', 'https://gruppe-adler.de');
            await agent.get('/api/v1/auth/me').expect(401);
        });
    });
});
