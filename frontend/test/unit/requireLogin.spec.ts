import { beforeEach, describe, expect, it, vi } from 'vitest';
import { requireLogin } from '@/plugins/requireLogin';
import { user } from '@/services/user';

const to = { path: '/edit/technik/server', fullPath: '/edit/technik/server?a=1#b' };
const assign = vi.fn();

beforeEach(() => {
    assign.mockReset();
    user.value = null;
    vi.stubGlobal('window', { location: { origin: 'https://gruppe-adler.de', assign } });
});

describe('requireLogin', () => {
    it('lets logged in users pass', async () => {
        const loggedIn = { sub: '1', roles: [] };
        vi.stubGlobal('fetch', vi.fn(async () => Response.json({ authenticated: true, user: loggedIn })));

        expect(await requireLogin(to)).toBe(true);

        expect(user.value).toEqual(loggedIn);
        expect(assign).not.toHaveBeenCalled();
    });

    it('sends others to the login and back to the edit page, also if the session expired', async () => {
        user.value = { sub: '1', roles: [] };
        vi.stubGlobal('fetch', vi.fn(async () => Response.json({ authenticated: false }, { status: 401 })));

        expect(await requireLogin(to)).toBe(false);

        expect(user.value).toBeNull();
        const url = new URL(assign.mock.calls[0][0]);
        expect(url.pathname).toBe('/api/v1/auth/login');
        expect(url.searchParams.get('returnTo')).toBe(to.fullPath);
    });

    it.each([['/edit/technik/server', '/technik/server'], ['/edit', '/']])('shows the page without editor if the check fails: %s', async (path, expected) => {
        vi.spyOn(console, 'error').mockImplementation(() => {});
        vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('Failed to fetch'); }));

        expect(await requireLogin({ path, fullPath: path })).toBe(expected);
        expect(assign).not.toHaveBeenCalled();
    });
});
