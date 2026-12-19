/**
 * Origins which may send requests with the session cookie. Anchored on both sides, because
 * e.g. evilgruppe-adler.de could be registered by anyone. localhost is used by the dev server of the frontend.
 */
export const ALLOWED_ORIGINS = [
    /^https:\/\/(?:[a-z0-9-]+\.)*gruppe-adler\.de$/i,
    /^https?:\/\/(?:localhost|127\.0\.0\.1)(?::[0-9]+)?$/i
];
