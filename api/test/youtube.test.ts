import { describe, expect, it } from 'vitest';
import { parseYoutubeId } from '../src/utils/youtube.js';

describe('parseYoutubeId', () => {
    it.each([
        'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
        'https://www.youtube.com/watch?list=abc&v=dQw4w9WgXcQ&t=10s',
        'https://m.youtube.com/watch?v=dQw4w9WgXcQ',
        'https://youtu.be/dQw4w9WgXcQ?si=abc',
        ' youtu.be/dQw4w9WgXcQ ',
        'https://youtube.com/shorts/dQw4w9WgXcQ',
        'https://www.youtube.com/live/dQw4w9WgXcQ?feature=share',
        'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ'
    ])('finds the id in %s', (url) => {
        expect(parseYoutubeId(url)).toBe('dQw4w9WgXcQ');
    });

    it.each([
        '',
        'not a url',
        'https://www.youtube.com/user/gruppeadler',
        'https://www.youtube.com/watch?v=tooshort',
        'https://youtu.be/../../etc/passwd',
        'https://youtube.com.evil.example/watch?v=dQw4w9WgXcQ',
        'https://vimeo.com/watch?v=dQw4w9WgXcQ'
    ])('rejects %j', (url) => {
        expect(parseYoutubeId(url)).toBeNull();
    });
});
