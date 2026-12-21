import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ContentInheritType } from '../../content/ContentInheritType';
import { type ContentWizardPanel } from '../ContentWizardPanel';

const mocks = vi.hoisted(() => ({
    openConfirmDialog: vi.fn<() => Promise<boolean>>(),
    restoredInherit: [] as unknown[],
    restoreRequests: 0,
    setWizardReadOnly: vi.fn(),
    showFeedback: vi.fn(),
}));

vi.mock('../../../v6/shared/dialogs/confirmDialog.store', () => ({ openConfirmDialog: mocks.openConfirmDialog }));
vi.mock('../../../v6/pages/wizard/model/wizardContent.store', () => ({ setWizardReadOnly: mocks.setWizardReadOnly }));

vi.mock('@enonic/lib-admin-ui/util/Messages', () => ({ i18n: (key: string) => key }));
vi.mock('@enonic/lib-admin-ui/notify/MessageBus', () => ({ showFeedback: mocks.showFeedback }));
vi.mock('@enonic/lib-admin-ui/DefaultErrorHandler', () => ({ DefaultErrorHandler: { handle: vi.fn() } }));

vi.mock('../../resource/RestoreInheritRequest', () => ({
    RestoreInheritRequest: class {
        setContentId(): this {
            return this;
        }

        setInherit(inherit: unknown[]): this {
            mocks.restoredInherit = inherit;
            return this;
        }

        sendAndParse(): Promise<void> {
            mocks.restoreRequests += 1;
            return Promise.resolve();
        }
    },
}));

vi.mock('../../resource/GetContentByIdRequest', () => ({
    GetContentByIdRequest: class {
        sendAndParse(): Promise<unknown> {
            return Promise.resolve({ id: 'restored' });
        }
    },
}));

import { ResetContentAction } from './ResetContentAction';

const wizardActions = {
    setContent: vi.fn(),
    refreshState: vi.fn(),
    refreshActions: vi.fn(() => Promise.resolve()),
};
wizardActions.setContent.mockReturnValue(wizardActions);

const content = {
    getContentId: () => 'content-id',
    isDataInherited: () => false,
    isSortInherited: () => true,
    isParentInherited: () => true,
    isNameInherited: () => false,
};

const wizard = {
    getContent: () => content,
    replacePersistedContent: vi.fn(),
    getWizardActions: () => wizardActions,
    setEnabled: vi.fn(),
};

// The action reads only the members above, so a partial panel is enough.
const createAction = (): ResetContentAction => new ResetContentAction(wizard as unknown as ContentWizardPanel);

describe('ResetContentAction', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        wizardActions.setContent.mockReturnValue(wizardActions);
        mocks.restoredInherit = [];
        mocks.restoreRequests = 0;
    });

    it('asks to confirm the reset', () => {
        mocks.openConfirmDialog.mockResolvedValue(false);

        createAction().execute();

        expect(mocks.openConfirmDialog).toHaveBeenCalledExactlyOnceWith({
            title: 'dialog.confirm.title',
            description: 'dialog.confirm.resetInheritance',
        });
    });

    it('restores the inheritance after the request is confirmed', async () => {
        mocks.openConfirmDialog.mockResolvedValue(true);

        createAction().execute();

        await vi.waitFor(() => expect(mocks.setWizardReadOnly).toHaveBeenCalledExactlyOnceWith(true));
        expect(mocks.restoreRequests).toBe(1);
        expect(mocks.restoredInherit).toEqual([ContentInheritType.CONTENT, ContentInheritType.NAME]);
        expect(wizard.replacePersistedContent).toHaveBeenCalledExactlyOnceWith({ id: 'restored' });
        expect(wizard.setEnabled).toHaveBeenCalledExactlyOnceWith(false);
        expect(mocks.showFeedback).toHaveBeenCalledExactlyOnceWith('notify.content.reset');
    });

    it('leaves the content as it is when the request is cancelled', async () => {
        mocks.openConfirmDialog.mockResolvedValue(false);

        createAction().execute();
        await Promise.resolve();
        await Promise.resolve();

        expect(mocks.restoreRequests).toBe(0);
        expect(wizard.replacePersistedContent).not.toHaveBeenCalled();
        expect(wizard.setEnabled).not.toHaveBeenCalled();
        expect(mocks.setWizardReadOnly).not.toHaveBeenCalled();
    });
});
