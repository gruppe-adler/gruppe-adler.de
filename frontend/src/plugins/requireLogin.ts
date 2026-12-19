import type { RouteLocationNormalized } from 'vue-router';
import { authenticate, login } from '@/services/sso';
import { user } from '@/services/user';

/**
 * Navigation guard for the /edit routes: logged out users are sent to the login, which brings them back afterwards.
 * Always asks the server, because the session could have expired since the page was loaded.
 */
export async function requireLogin (to: Pick<RouteLocationNormalized, 'path' | 'fullPath'>): Promise<boolean | string> {
    try {
        user.value = await authenticate();
    } catch (err) {
        // the login wouldn't work either, so show the page without the editor
        console.error(err);
        return to.path.replace(/^\/edit/i, '') || '/';
    }

    if (user.value !== null) return true;

    login(to.fullPath);
    return false;
}
