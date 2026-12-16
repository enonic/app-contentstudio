/**
 * Creates a function that runs immediately on the first call. Calls that follow
 * within the delay do not run; the last of them runs once the calls stop for
 * the delay.
 *
 * Example timeline with 300ms delay:
 * t=0ms:   call1 → runs
 * t=100ms: call2 → scheduled for t=400ms
 * t=200ms: call3 → rescheduled for t=500ms
 * t=500ms: call3 runs
 *
 * @param fn - The function to run
 * @param delay - The quiet time in milliseconds
 * @returns Function with a cancel method
 */
export function createRunOnceAndDebounce<A extends unknown[]>(
    fn: (...args: A) => void,
    delay: number,
): ((...args: A) => void) & { cancel: () => void } {
    let timeoutId: ReturnType<typeof setTimeout> | undefined;
    let isTrailing = false;

    const run = (...args: A): void => {
        const isCalledNow = !isTrailing && timeoutId == null;

        clearTimeout(timeoutId);
        timeoutId = setTimeout(() => {
            timeoutId = undefined;
            if (isTrailing) fn(...args);
            isTrailing = false;
        }, delay);

        if (isCalledNow) {
            fn(...args);
        } else {
            isTrailing = true;
        }
    };

    run.cancel = (): void => {
        clearTimeout(timeoutId);
        timeoutId = undefined;
        isTrailing = false;
    };

    return run;
}
