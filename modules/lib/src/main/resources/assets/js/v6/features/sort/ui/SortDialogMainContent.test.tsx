import { act, cleanup, fireEvent, render, screen } from '@testing-library/preact';
import { atom } from 'nanostores';
import type { ReactNode } from 'react';
import { afterEach, expect, it, vi } from 'vitest';

vi.mock('@enonic/ui', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@enonic/ui')>()),
    Dialog: {
        Content: ({ children }: { children: ReactNode }) => <div>{children}</div>,
        DefaultHeader: ({ children }: { children: ReactNode }) => <header>{children}</header>,
        Body: ({ children }: { children: ReactNode }) => <div>{children}</div>,
        Footer: ({ children }: { children: ReactNode }) => <footer>{children}</footer>,
    },
}));
vi.mock('../../../shared/lib/hooks/useI18n', () => ({ useI18n: (key: string) => key }));
vi.mock('../../../shared/lib/hooks/useDialogInitialFocus', () => ({ useDialogInitialFocus: () => vi.fn() }));
vi.mock('../lib/useSortDialogBatchLoader', () => ({ useSortDialogBatchLoader: () => vi.fn() }));
vi.mock('./SortElementSelector', () => ({ SortElementSelector: () => null }));
vi.mock('../../../entities/content/ui/items', () => ({
    SortContentListItem: ({ content }: { content: { id: string } }) => <div>{content.id}</div>,
    SortContentListItemSkeleton: () => null,
}));
vi.mock('../model/sortDialog.store', () => ({
    $sortDialogRows: atom([
        { id: 'first', content: { id: 'First item' } },
        { id: 'second', content: { id: 'Second item' } },
    ]),
    $sortDialog: atom({ idsLoading: false, idsFailed: false, failedBatches: [], selectedOptionId: 'manual' }),
    $isSortDialogReady: atom(true),
    ensureSortDialogBatchLoaded: vi.fn(),
    isSortDialogBatchFailed: () => false,
    reorderSortDialogItems: vi.fn(),
    setSortDialogOrderSelection: vi.fn(),
    startSortDialogManualReorder: vi.fn(),
    submitSortDialogAction: vi.fn(),
}));

import { SortDialogMainContent } from './SortDialogMainContent';

afterEach(cleanup);

it('preserves arrow navigation between sortable rows', async () => {
    render(<SortDialogMainContent />);
    const rows = ['First item', 'Second item'].map((name) => screen.getByText(name).parentElement!);
    expect(rows.map((row) => row.tabIndex)).toEqual([0, -1]);
    expect(rows[0].hasAttribute('aria-disabled')).toBe(false);
    rows[0].focus();
    fireEvent.keyDown(rows[0], { key: 'ArrowDown' });
    await vi.waitFor(() => expect(document.activeElement).toBe(rows[1]));
});

it('preserves Space-based row sorting without adding disabled state to the row', async () => {
    render(<SortDialogMainContent />);
    const row = screen.getByText('First item').parentElement!;
    const list = row.parentElement!;
    row.focus();
    await act(async () => {
        fireEvent.keyDown(row, { key: ' ', code: 'Space' });
    });
    expect(list.getAttribute('data-drag-active')).toBe('true');
    expect(row.hasAttribute('aria-disabled')).toBe(false);
    expect(document.activeElement).toBe(row);
    await new Promise((resolve) => setTimeout(resolve, 0));
    await act(async () => {
        fireEvent.keyDown(row, { key: 'Escape', code: 'Escape' });
    });
    expect(list.hasAttribute('data-drag-active')).toBe(false);
    expect(document.activeElement).toBe(row);
});
