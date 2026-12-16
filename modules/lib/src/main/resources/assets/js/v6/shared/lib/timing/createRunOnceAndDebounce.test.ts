import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createRunOnceAndDebounce } from './createRunOnceAndDebounce';

describe('createRunOnceAndDebounce', () => {
    beforeEach(() => {
        vi.useFakeTimers();
    });

    afterEach(() => {
        vi.restoreAllMocks();
        vi.useRealTimers();
    });

    it('should run the first call immediately', () => {
        const fn = vi.fn();
        const run = createRunOnceAndDebounce(fn, 300);

        run('a');

        expect(fn).toHaveBeenCalledTimes(1);
        expect(fn).toHaveBeenCalledWith('a');
    });

    it('should not run again when no other call follows', () => {
        const fn = vi.fn();
        const run = createRunOnceAndDebounce(fn, 300);

        run('a');
        vi.advanceTimersByTime(1000);

        expect(fn).toHaveBeenCalledTimes(1);
    });

    it('should run the last of the calls that follow once they stop', () => {
        const fn = vi.fn();
        const run = createRunOnceAndDebounce(fn, 300);

        run('a');
        vi.advanceTimersByTime(100);
        run('b');
        vi.advanceTimersByTime(100);
        run('c');

        vi.advanceTimersByTime(299);
        expect(fn).toHaveBeenCalledTimes(1);

        vi.advanceTimersByTime(1);
        expect(fn).toHaveBeenCalledTimes(2);
        expect(fn).toHaveBeenLastCalledWith('c');
    });

    it('should run immediately again after the delay passed', () => {
        const fn = vi.fn();
        const run = createRunOnceAndDebounce(fn, 300);

        run('a');
        vi.advanceTimersByTime(300);
        run('b');

        expect(fn).toHaveBeenCalledTimes(2);
        expect(fn).toHaveBeenLastCalledWith('b');
    });

    it('should not run a pending call after cancel', () => {
        const fn = vi.fn();
        const run = createRunOnceAndDebounce(fn, 300);

        run('a');
        run('b');
        run.cancel();
        vi.advanceTimersByTime(1000);

        expect(fn).toHaveBeenCalledTimes(1);
    });
});
