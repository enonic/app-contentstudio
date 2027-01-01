import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/preact';
import { errAsync, okAsync } from 'neverthrow';
import type { WritableAtom } from 'nanostores';
import type { ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ContentId } from '../../../../../app/content/ContentId';
import { ContentName } from '../../../../../app/content/ContentName';
import { ContentPath } from '../../../../../app/content/ContentPath';
import { type ContentSummary, ContentSummaryBuilder } from '../../../../../app/content/ContentSummary';
import { CONTENT_TYPE, type ContentTypeName } from '../../../../shared/lib/cms/schema/contentTypeName';
import { toLegacyContentTypeName } from '../../../../shared/lib/cms/schema/legacy';
import { ImportContentWidget } from './ImportContentWidget';

const stores = vi.hoisted(() => ({
    content: undefined as unknown as WritableAtom<ContentSummary | null>,
}));

const mocks = vi.hoisted(() => ({ fetchAllowsChildContent: vi.fn() }));

vi.unmock('@enonic/ui');

vi.mock('../../model/contextContent.store', async () => {
    const { atom: createAtom } = await import('nanostores');
    stores.content = createAtom<ContentSummary | null>(null);
    return { $contextContent: stores.content };
});

vi.mock('../../model/contextWidgets.store', async () => {
    const { atom: createAtom } = await import('nanostores');
    return {
        $isContextOpen: createAtom(true),
        $activeWidgetId: createAtom('com.example.app:import-content'),
    };
});

vi.mock('../../../../shared/lib/widget/import-content', () => ({
    getImportContentWidgetKey: (): string => 'com.example.app:import-content',
}));

vi.mock('../../api/importContent.api', () => ({
    fetchExports: () => okAsync(['first.zip']),
}));

vi.mock('../../../../entities/content/ui/content/ContentLabel', () => ({
    ContentLabel: (): ReactElement => <div data-component="ContentLabel" />,
}));

vi.mock('../../../../entities/schema', () => ({
    fetchAllowsChildContent: mocks.fetchAllowsChildContent,
}));

vi.mock('./ImportContentExportDialog', () => ({
    ImportContentExportDialog: (): null => null,
}));

vi.mock('./ImportContentImportDialog', () => ({
    ImportContentImportDialog: (): ReactElement => <div data-component="ImportContentImportDialog" />,
}));

const createContent = (type: ContentTypeName): ContentSummary =>
    new ContentSummaryBuilder()
        .setId('id')
        .setContentId(new ContentId('id'))
        .setName(new ContentName('item'))
        .setDisplayName('item')
        .setPath(ContentPath.create().fromString('/item').build())
        .setType(toLegacyContentTypeName(type))
        .build();

const renderWidget = async (): Promise<void> => {
    render(<ImportContentWidget />);
    await act(async () => {
        await Promise.resolve();
    });
};

const selectExport = async (): Promise<void> => {
    await act(async () => {
        fireEvent.click(screen.getByRole('radio', { name: 'first.zip' }));
    });
};

const getImportButton = (): HTMLButtonElement => {
    const buttons = screen.getAllByRole('button') as HTMLButtonElement[];
    const button = buttons.find((item) => item.textContent?.includes('widget.import.button'));
    if (!button) throw new Error('Import button not found');
    return button;
};

describe('ImportContentWidget', () => {
    beforeEach(() => {
        mocks.fetchAllowsChildContent.mockReturnValue(okAsync(true));
    });

    afterEach(() => {
        cleanup();
        stores.content.set(null);
    });

    it('enables import for a folder once an export is selected', async () => {
        stores.content.set(createContent(CONTENT_TYPE.FOLDER));
        await renderWidget();
        await selectExport();

        expect(getImportButton().disabled).toBe(false);
        expect(screen.queryByText('#widget.import.status.error.target#')).toBeNull();
    });

    it.each([CONTENT_TYPE.MEDIA_IMAGE, CONTENT_TYPE.MEDIA_TEXT])(
        'disables import and explains why for %s',
        async (type) => {
            stores.content.set(createContent(type));
            await renderWidget();
            await selectExport();

            expect(getImportButton().disabled).toBe(true);
            expect(screen.getByText('#widget.import.status.error.target#')).toBeTruthy();
        },
    );

    it('should disable import for a custom type that disallows children', async () => {
        mocks.fetchAllowsChildContent.mockReturnValue(okAsync(false));
        stores.content.set(createContent('com.example.app:leaf'));
        await renderWidget();
        await selectExport();

        await waitFor(() => expect(getImportButton().disabled).toBe(true));
        expect(mocks.fetchAllowsChildContent).toHaveBeenCalledWith('com.example.app:leaf');
        expect(screen.getByText('#widget.import.status.error.target#')).toBeTruthy();
    });

    it('should keep import enabled when the type check fails', async () => {
        mocks.fetchAllowsChildContent.mockReturnValue(errAsync(new Error('Not found')));
        stores.content.set(createContent('com.example.app:missing'));
        await renderWidget();
        await selectExport();

        expect(getImportButton().disabled).toBe(false);
    });

    it('should enable import again when a folder is selected after a blocked type', async () => {
        mocks.fetchAllowsChildContent.mockImplementation((type: string) => okAsync(type === CONTENT_TYPE.FOLDER));
        stores.content.set(createContent('com.example.app:leaf'));
        await renderWidget();
        await waitFor(() => expect(screen.getByText('#widget.import.status.error.target#')).toBeTruthy());

        await act(async () => stores.content.set(createContent(CONTENT_TYPE.FOLDER)));
        await selectExport();

        expect(getImportButton().disabled).toBe(false);
    });
});
