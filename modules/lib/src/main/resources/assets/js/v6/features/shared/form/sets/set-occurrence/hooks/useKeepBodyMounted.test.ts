import { renderHook } from '@testing-library/preact';
import { describe, expect, it } from 'vitest';
import { useKeepBodyMounted } from './useKeepBodyMounted';

type Props = { shown: boolean; keepMounted: boolean };

function setup(initialProps: Props) {
    return renderHook(({ shown, keepMounted }: Props) => useKeepBodyMounted(shown, keepMounted), { initialProps });
}

describe('useKeepBodyMounted', () => {
    it('should not keep a body that was never shown', () => {
        const { result } = setup({ shown: false, keepMounted: true });

        expect(result.current).toBe(false);
    });

    it('should keep a body that was shown and then collapsed', () => {
        const { result, rerender } = setup({ shown: true, keepMounted: true });

        rerender({ shown: false, keepMounted: true });

        expect(result.current).toBe(true);
    });

    it('should drop a collapsed body once keeping is turned off', () => {
        const { result, rerender } = setup({ shown: true, keepMounted: true });

        rerender({ shown: false, keepMounted: true });
        rerender({ shown: false, keepMounted: false });

        expect(result.current).toBe(false);

        rerender({ shown: false, keepMounted: true });

        expect(result.current).toBe(false);
    });

    it('should not keep a body without the request', () => {
        const { result, rerender } = setup({ shown: true, keepMounted: false });

        rerender({ shown: false, keepMounted: false });

        expect(result.current).toBe(false);
    });
});
