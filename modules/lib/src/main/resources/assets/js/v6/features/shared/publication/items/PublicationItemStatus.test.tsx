import { act, cleanup, fireEvent, render } from '@testing-library/preact';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PublicationItemStatus } from './PublicationItemStatus';

vi.unmock('@enonic/ui');
vi.mock('../../../../shared/lib/hooks/useI18n', () => ({
    useI18n: (key: string, ...args: unknown[]) => [key, ...args].join(' '),
}));

const root = (): HTMLElement => {
    const element = document.querySelector<HTMLElement>('[data-component="PublicationItemStatus"]');
    if (element == null) throw new Error('The status is not rendered');

    return element;
};

const iconStatuses = (): (string | null)[] =>
    [...root().querySelectorAll('[data-status]')].map((icon) => icon.getAttribute('data-status'));

const tooltip = (): Element | null => document.querySelector('[data-component="Tooltip.Content"]');

describe('PublicationItemStatus', () => {
    afterEach(() => {
        cleanup();
        vi.restoreAllMocks();
        vi.useRealTimers();
    });

    it('should show "Ready" when nothing stands in the way', () => {
        render(<PublicationItemStatus blockers={[]} />);

        expect(iconStatuses()).toEqual(['ready']);
        expect(root().textContent).toBe('dialog.publication.item.ready');
    });

    it('should show the only blocker by its name', () => {
        render(<PublicationItemStatus blockers={['no-permission']} />);

        expect(iconStatuses()).toEqual(['no-permission']);
        expect(root().textContent).toBe('dialog.publication.item.noPermission');
    });

    it('should show an icon for each of several blockers, in their order, and how many they are', () => {
        render(<PublicationItemStatus blockers={['invalid', 'in-progress', 'no-permission']} />);

        expect(iconStatuses()).toEqual(['invalid', 'in-progress', 'no-permission']);
        expect(root().querySelector('.truncate')?.textContent).toBe('dialog.publication.item.blockers 3');
    });

    it('should name several blockers in a tooltip', async () => {
        vi.useFakeTimers();
        render(<PublicationItemStatus blockers={['invalid', 'in-progress']} />);

        fireEvent.mouseEnter(root());
        await act(async () => {
            vi.advanceTimersByTime(300);
        });

        expect(tooltip()?.textContent).toBe('dialog.publication.item.invalid, dialog.publication.item.inProgress');
    });

    it('should have no tooltip for one blocker', async () => {
        vi.useFakeTimers();
        render(<PublicationItemStatus blockers={['invalid']} />);

        fireEvent.mouseEnter(root());
        await act(async () => {
            vi.advanceTimersByTime(300);
        });

        expect(tooltip()).toBeNull();
    });
});
