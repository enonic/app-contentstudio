import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
    items: [] as { getId: () => string }[],
    enabled: true,
    openEditContentTab: vi.fn(),
    openNewIssueDialog: vi.fn(),
    openRequestPublishDialog: vi.fn(),
    openSortDialog: vi.fn(),
    notifyWarning: vi.fn(),
}));

vi.mock('../../../../app/action/PreviewActionHelper', () => ({ PreviewActionHelper: class {} }));

vi.mock('../../../entities/content', () => ({ getCurrentItems: () => mocks.items }));
vi.mock('../../../features/delete/model/deleteDialog.store', () => ({ openDeleteDialog: vi.fn() }));
vi.mock('../../../features/duplicate/model/duplicateDialog.store', () => ({ openDuplicateDialog: vi.fn() }));
vi.mock('../../../features/issues/model/newIssueDialog.store', () => ({
    openNewIssueDialog: mocks.openNewIssueDialog,
}));
vi.mock('../../../features/move/model/moveDialog.store', () => ({ openMoveDialog: vi.fn() }));
vi.mock('../../../features/new-content/model/newContentDialog.store', () => ({ openNewContentDialog: vi.fn() }));
vi.mock('../../../features/publish/model/publishDialog.commands', () => ({ openPublishDialog: vi.fn() }));
vi.mock('../../../features/request-publish/model/requestPublishDialog.store', () => ({
    openRequestPublishDialog: mocks.openRequestPublishDialog,
}));
vi.mock('../../../features/sort/model/sortDialog.store', () => ({ openSortDialog: mocks.openSortDialog }));
vi.mock('../../../features/unpublish/model/unpublishDialog.store', () => ({ openUnpublishDialog: vi.fn() }));
vi.mock('../../../shared/i18n', () => ({ i18n: (key: string) => key }));
vi.mock('../../../shared/lib/url/navigation', () => ({ openEditContentTab: mocks.openEditContentTab }));
vi.mock('../../../shared/notifications', () => ({ notifyWarning: mocks.notifyWarning }));
vi.mock('../../../widgets/inspectors/model/liveViewWidgets.store', () => ({ $activeWidget: { get: () => undefined } }));
vi.mock('../../../widgets/preview-panel/model/previewResolution.store', () => ({
    getResolvedPreviewExtension: () => undefined,
}));
vi.mock('./browseActions.store', () => ({
    $browseActions: { get: () => new Proxy({}, { get: () => ({ enabled: mocks.enabled }) }) },
}));
vi.mock('./browseSearch.service', () => ({ toggleBrowseSearch: vi.fn() }));

import { executeBrowseAction } from './browseActions.commands';

describe('executeBrowseAction', () => {
    beforeEach(() => {
        mocks.items = [{ getId: () => 'a' }, { getId: () => 'b' }];
        mocks.enabled = true;
        vi.clearAllMocks();
    });

    it('opens the request publish dialog with the current items', () => {
        executeBrowseAction('requestPublish');

        expect(mocks.openRequestPublishDialog).toHaveBeenCalledExactlyOnceWith(mocks.items);
    });

    it('opens the new issue dialog with the current items', () => {
        executeBrowseAction('createIssue');

        expect(mocks.openNewIssueDialog).toHaveBeenCalledExactlyOnceWith(mocks.items);
    });

    it('opens the sort dialog for the first current item', () => {
        executeBrowseAction('sort');

        expect(mocks.openSortDialog).toHaveBeenCalledExactlyOnceWith(mocks.items[0]);
    });

    it('does not open the sort dialog when there is no current item', () => {
        mocks.items = [];

        executeBrowseAction('sort');

        expect(mocks.openSortDialog).not.toHaveBeenCalled();
    });

    it('opens an edit tab for every current item', () => {
        executeBrowseAction('edit');

        expect(mocks.openEditContentTab.mock.calls).toEqual([['a'], ['b']]);
    });

    it('warns instead of editing more than 50 items', () => {
        mocks.items = Array.from({ length: 51 }, (_, index) => ({ getId: () => String(index) }));

        executeBrowseAction('edit');

        expect(mocks.openEditContentTab).not.toHaveBeenCalled();
        expect(mocks.notifyWarning).toHaveBeenCalledExactlyOnceWith('notify.edit.tooMuch');
    });

    it('does nothing while the action is disabled', () => {
        mocks.enabled = false;

        executeBrowseAction('createIssue');

        expect(mocks.openNewIssueDialog).not.toHaveBeenCalled();
    });
});
