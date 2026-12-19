/** Returns a function which runs the given tasks one after another, in the order they were added */
export function createQueue (): <T>(task: () => Promise<T>) => Promise<T> {
    let last: Promise<unknown> = Promise.resolve();

    return async <T>(task: () => Promise<T>): Promise<T> => {
        const result = last.then(task);
        // a failed task must not prevent the following ones from running
        last = result.catch(() => null);
        return await result;
    };
}
