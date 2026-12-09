import { render, screen } from '@testing-library/preact';
import { describe, expect, it, vi } from 'vitest';
import { BrowseAppShell } from './BrowseAppShell';

vi.mock('./BrowseSidebar', () => ({
    BrowseSidebar: () => <nav aria-label="Sidebar" />,
}));

vi.mock('./BrowseAppBar', () => ({
    BrowseAppBar: () => <header />,
}));

vi.mock('./ui/widgets/SidebarWidgetPanels', () => ({
    SidebarWidgetPanels: () => <main aria-label="Content" />,
}));

describe('BrowseAppShell', () => {
    it('keeps navigation and the application header outside the content landmark', () => {
        render(<BrowseAppShell />);

        const main = screen.getByRole('main', { name: 'Content' });
        expect(screen.getAllByRole('main')).toHaveLength(1);
        expect(main.contains(screen.getByRole('navigation'))).toBe(false);
        expect(main.contains(screen.getByRole('banner'))).toBe(false);
    });
});
