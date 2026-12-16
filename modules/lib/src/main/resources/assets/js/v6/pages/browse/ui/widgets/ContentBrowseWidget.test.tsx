import { cleanup, render, waitFor } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setKeyBindingsShelved } from '../../../../shared/app-state/keyBindingsShelved.store';
import { ContentBrowseWidget } from './ContentBrowseWidget';

const mocks = vi.hoisted(() => ({
    useBrowseShortcuts: vi.fn(),
    watchProjectAvailability: vi.fn(),
}));

vi.mock('../useBrowseShortcuts', () => ({ useBrowseShortcuts: mocks.useBrowseShortcuts }));

vi.mock('../../model/browseRoute.service', () => ({ watchProjectAvailability: mocks.watchProjectAvailability }));

vi.mock('../BrowseToolbar', () => ({
    BrowseToolbar: () => <div data-component="BrowseToolbar" />,
}));

vi.mock('../layout/BrowseLayout', () => ({
    BrowseLayout: () => <div data-component="BrowseLayout" />,
}));

describe('ContentBrowseWidget', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mocks.watchProjectAvailability.mockImplementation(() => () => undefined);
        setKeyBindingsShelved(false);
    });

    afterEach(() => cleanup());

    it('renders the toolbar and the layout', () => {
        const { container } = render(<ContentBrowseWidget active />);

        const widget = container.querySelector('[data-component="ContentBrowseWidget"]');

        expect(widget?.querySelector('[data-component="BrowseToolbar"]')).not.toBeNull();
        expect(widget?.querySelector('[data-component="BrowseLayout"]')).not.toBeNull();
    });

    it('binds the browse shortcuts while it is active', () => {
        render(<ContentBrowseWidget active />);

        expect(mocks.useBrowseShortcuts).toHaveBeenLastCalledWith(true);
    });

    it('does not bind the browse shortcuts while it is hidden', () => {
        render(<ContentBrowseWidget active={false} />);

        expect(mocks.useBrowseShortcuts).toHaveBeenLastCalledWith(false);
    });

    it('does not bind the browse shortcuts while a dialog has the key bindings shelved', () => {
        setKeyBindingsShelved(true);

        render(<ContentBrowseWidget active />);

        expect(mocks.useBrowseShortcuts).toHaveBeenLastCalledWith(false);
    });

    it('watches the project availability until it unmounts', async () => {
        // ? Not shared between the tests: the cleanup of an effect runs after the unmount, so it can run in the next test.
        const stopWatching = vi.fn();
        mocks.watchProjectAvailability.mockImplementation(() => stopWatching);

        const { unmount } = render(<ContentBrowseWidget active />);

        expect(mocks.watchProjectAvailability).toHaveBeenCalledOnce();
        expect(stopWatching).not.toHaveBeenCalled();

        unmount();

        await waitFor(() => expect(stopWatching).toHaveBeenCalledOnce());
    });
});
