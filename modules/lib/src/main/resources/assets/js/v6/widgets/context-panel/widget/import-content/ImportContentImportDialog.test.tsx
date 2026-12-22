import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/preact';
import { okAsync, ResultAsync } from 'neverthrow';
import type { ReactElement, ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ContentId } from '../../../../../app/content/ContentId';
import { type ContentSummary, ContentSummaryBuilder } from '../../../../../app/content/ContentSummary';
import { CONTENT_TYPE } from '../../../../shared/lib/cms/schema/contentTypeName';
import { toLegacyContentTypeName } from '../../../../shared/lib/cms/schema/legacy';
import type { ImportResult } from '../../api/importContent.api';
import { ImportContentImportDialog } from './ImportContentImportDialog';

const mocks = vi.hoisted(() => ({
    importContent: vi.fn(),
    fetchAllowsChildContent: vi.fn(),
    pathSelectorProps: {} as { onItemChange?: (item: unknown) => void; onSelectionChange?: (id: string) => void },
}));

vi.mock('@enonic/ui', () => {
    const Box = ({ children }: { children?: ReactNode }): ReactElement => <div>{children}</div>;
    return {
        Button: ({ label, disabled }: { label?: string; disabled?: boolean }): ReactElement => (
            <button type="submit" disabled={disabled}>
                {label}
            </button>
        ),
        Checkbox: (): null => null,
        IconButton: (): null => null,
        Tooltip: Box,
        Dialog: {
            Root: Box,
            Portal: Box,
            Overlay: (): null => null,
            Content: Box,
            Header: Box,
            Title: Box,
            DefaultClose: (): null => null,
            Body: Box,
            Footer: Box,
            Shortcut: Box,
        },
    };
});

vi.mock('../../api/importContent.api', () => ({ importContent: mocks.importContent }));

vi.mock('../../../../features/shared/selectors/path/PathSelector', () => ({
    PathSelector: (props: typeof mocks.pathSelectorProps): null => {
        mocks.pathSelectorProps = props;
        return null;
    },
}));

vi.mock('../../../../entities/schema', () => ({
    fetchAllowsChildContent: mocks.fetchAllowsChildContent,
}));

vi.mock('../../../../features/shared/selectors/path/PathSelectorRoot', () => ({
    ROOT_ID: 'root',
    createRootContent: (): null => null,
}));

const createResult = (overrides: Partial<ImportResult> = {}): ImportResult => ({
    addedNodes: [],
    updatedNodes: [],
    skippedNodes: [],
    importedBinaries: [],
    importErrors: [],
    ...overrides,
});

const createFolder = (): ContentSummary =>
    new ContentSummaryBuilder()
        .setId('folder')
        .setContentId(new ContentId('folder'))
        .setType(toLegacyContentTypeName(CONTENT_TYPE.FOLDER))
        .build();

const createDialog = (content: ContentSummary): ReactElement => (
    <ImportContentImportDialog open content={content} exportName="my-export" onClose={vi.fn()} />
);

const submitImport = async (result: ImportResult): Promise<void> => {
    mocks.importContent.mockReturnValue(okAsync(result));
    render(<ImportContentImportDialog open exportName="my-export" onClose={vi.fn()} />);
    fireEvent.submit(document.querySelector('form')!);
    await waitFor(() => expect(document.querySelector('form')).toBeNull());
};

describe('ImportContentImportDialog', () => {
    afterEach(() => {
        cleanup();
        vi.clearAllMocks();
    });

    it('lists the errors returned for nodes that were not imported', async () => {
        await submitImport(
            createResult({
                importErrors: [
                    { exception: 'NodeIdExistsException', message: 'Node already exists', stacktrace: [] },
                    { exception: 'ImportNodeException', message: '', stacktrace: [] },
                ],
            }),
        );

        const items = screen.getAllByRole('listitem').map((item) => item.textContent);
        expect(items).toEqual(['Node already exists', 'ImportNodeException']);
        expect(screen.getByRole('alert')).toBeTruthy();
    });

    it('shows no error block when every node was imported', async () => {
        await submitImport(createResult({ addedNodes: ['/content/a'] }));

        expect(screen.getByText('my-export')).toBeTruthy();
        expect(screen.queryByRole('alert')).toBeNull();
    });

    it('should not import into a picked item whose type disallows children', async () => {
        mocks.fetchAllowsChildContent.mockReturnValue(okAsync(false));
        render(<ImportContentImportDialog open exportName="my-export" onClose={vi.fn()} />);
        const button = screen.getByRole('button') as HTMLButtonElement;
        expect(button.disabled).toBe(false);

        await act(async () => {
            mocks.pathSelectorProps.onSelectionChange?.('leaf');
            mocks.pathSelectorProps.onItemChange?.({ getType: () => 'com.example.app:leaf' });
        });

        await waitFor(() => expect(button.disabled).toBe(true));
        expect(screen.getByText('#widget.import.status.error.target#')).toBeTruthy();

        fireEvent.submit(document.querySelector('form')!);
        expect(mocks.importContent).not.toHaveBeenCalled();
    });

    describe('when the same content is refreshed', () => {
        it('should keep the result and its errors', async () => {
            const importErrors = [{ exception: 'E', message: 'Node already exists', stacktrace: [] }];
            mocks.fetchAllowsChildContent.mockReturnValue(okAsync(true));
            mocks.importContent.mockReturnValue(okAsync(createResult({ importErrors })));
            const { rerender } = render(createDialog(createFolder()));
            fireEvent.submit(document.querySelector('form')!);
            await screen.findByRole('alert');

            await act(async () => rerender(createDialog(createFolder())));

            expect(screen.getByRole('alert')).toBeTruthy();
            expect(document.querySelector('form')).toBeNull();
        });

        it('should stay loading while the import is running', async () => {
            mocks.fetchAllowsChildContent.mockReturnValue(okAsync(true));
            mocks.importContent.mockReturnValue(ResultAsync.fromSafePromise(new Promise(() => undefined)));
            const { rerender } = render(createDialog(createFolder()));
            fireEvent.submit(document.querySelector('form')!);
            const button = screen.getByRole('button') as HTMLButtonElement;
            await waitFor(() => expect(button.disabled).toBe(true));

            await act(async () => rerender(createDialog(createFolder())));

            expect(button.disabled).toBe(true);
        });

        it('should keep the picked target', async () => {
            mocks.fetchAllowsChildContent.mockReturnValue(okAsync(true));
            mocks.importContent.mockReturnValue(okAsync(createResult()));
            const { rerender } = render(createDialog(createFolder()));
            await act(async () => {
                mocks.pathSelectorProps.onSelectionChange?.('other');
                mocks.pathSelectorProps.onItemChange?.({ getType: () => CONTENT_TYPE.FOLDER });
            });

            await act(async () => rerender(createDialog(createFolder())));
            fireEvent.submit(document.querySelector('form')!);

            await waitFor(() => expect(mocks.importContent).toHaveBeenCalledTimes(1));
            expect(mocks.importContent.mock.calls[0][0]).toBe('other');
        });
    });

    it('should not import into the initial content when its type disallows children', async () => {
        mocks.fetchAllowsChildContent.mockReturnValue(okAsync(false));
        render(createDialog(createFolder()));

        await waitFor(() => expect((screen.getByRole('button') as HTMLButtonElement).disabled).toBe(true));
    });
});
