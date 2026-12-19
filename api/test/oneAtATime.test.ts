import { expect, it } from 'vitest';
import { createQueue } from '../src/utils/oneAtATime.js';

it('runs tasks one after another and continues after a failed one', async () => {
    const oneAtATime = createQueue();
    const log: string[] = [];
    const task = (name: string, fails = false) => async (): Promise<string> => {
        log.push(`start ${name}`);
        await new Promise(resolve => { setImmediate(resolve); });
        log.push(`end ${name}`);
        if (fails) throw new Error(name);
        return name;
    };

    const results = await Promise.allSettled([oneAtATime(task('a')), oneAtATime(task('b', true)), oneAtATime(task('c'))]);

    expect(log).toEqual(['start a', 'end a', 'start b', 'end b', 'start c', 'end c']);
    expect(results).toMatchObject([{ value: 'a' }, { status: 'rejected' }, { value: 'c' }]);
});
