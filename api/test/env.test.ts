import { afterEach, describe, expect, it } from 'vitest';
import { requireEnv } from '../src/utils/env.js';

describe('requireEnv', () => {
    afterEach(() => {
        delete process.env.TEST_REQUIRE_ENV;
    });

    it('returns the value of a set variable', () => {
        process.env.TEST_REQUIRE_ENV = 'value';
        expect(requireEnv('TEST_REQUIRE_ENV')).toBe('value');
    });

    it('throws for a missing variable', () => {
        expect(() => requireEnv('TEST_REQUIRE_ENV')).toThrow('Missing required environment variable: TEST_REQUIRE_ENV');
    });

    it('throws for an empty variable', () => {
        process.env.TEST_REQUIRE_ENV = '';
        expect(() => requireEnv('TEST_REQUIRE_ENV')).toThrow();
    });
});
