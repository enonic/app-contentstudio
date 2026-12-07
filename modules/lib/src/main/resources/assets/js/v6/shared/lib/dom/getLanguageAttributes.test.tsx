import { cleanup, render, screen } from '@testing-library/preact';
import { createRef } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { getLanguageAttributes } from './getLanguageAttributes';

afterEach(cleanup);

describe('getLanguageAttributes', () => {
    it('restores inherited language when a rendered language is cleared', () => {
        const Name = ({ language }: { language?: string }) => (
            <div lang="en">
                <span {...getLanguageAttributes(language)}>Name</span>
            </div>
        );
        const { rerender } = render(<Name language="no" />);
        const name = screen.getByText('Name');
        expect(name.lang).toBe('no');

        rerender(<Name />);

        expect(name.hasAttribute('lang')).toBe(false);
        expect(name.closest('[lang]')?.getAttribute('lang')).toBe('en');
    });

    it('preserves an existing input ref through language changes and unmounting', () => {
        const inputRef = createRef<HTMLTextAreaElement>();
        const { rerender, unmount } = render(<textarea {...getLanguageAttributes('no', inputRef)} />);
        const input = screen.getByRole('textbox');
        expect(inputRef.current).toBe(input);

        rerender(<textarea {...getLanguageAttributes(undefined, inputRef)} />);
        expect(inputRef.current).toBe(input);
        expect(input.hasAttribute('lang')).toBe(false);

        unmount();
        expect(inputRef.current).toBeNull();
    });
});
