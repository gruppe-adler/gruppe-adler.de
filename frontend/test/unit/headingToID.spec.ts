import { describe, expect, it } from 'vitest';
import { headingToID } from '@/services/headingToID';

describe('headingToID', () => {
    it('lowercases and replaces whitespace with dashes', () => {
        expect(headingToID('Über uns')).toBe('über-uns');
        expect(headingToID('Wer wir sind\tund was\nwir tun')).toBe('wer-wir-sind-und-was-wir-tun');
    });

    it('keeps one dash per whitespace character', () => {
        expect(headingToID('A  B')).toBe('a--b');
    });
});
