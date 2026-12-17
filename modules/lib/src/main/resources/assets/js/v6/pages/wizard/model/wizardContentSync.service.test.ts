import { notifyInfo } from '../../../shared/notifications';
import { errAsync, ok, okAsync } from 'neverthrow';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ContentId } from '../../../../app/content/ContentId';
import type { Content } from '../../../../app/content/Content';
import type { ContentSummary } from '../../../../app/content/ContentSummary';
import { WorkflowState } from '../../../shared/lib/cms/content/WorkflowState';
import { emitContentUpdated } from '../../../shared/socket/socket.store';
import {
    applyOwnContentUpdate,
    cleanupWizardContentSyncService,
    initWizardContentSyncService,
    recordOwnContentModification,
    refreshWizardAfterSessionRecovery,
} from './wizardContentSync.service';

const CONTENT_ID = 'content-1';
const BASE_MODIFIED_MS = 1_000;

const mocks = vi.hoisted(() => ({
    persistedCallback: { current: null as ((content: Content) => void) | null },
    persistedWorkflowState: { current: null as WorkflowState | null },
    applyWorkflowFromServer: vi.fn(),
    applyServerSidePersistedContent: vi.fn(() => ({ syncedMixinNames: new Set<string>() })),
    fetchContentById: vi.fn(),
    setWizardReadOnly: vi.fn(),
    canModify: vi.fn(() => true),
}));

vi.mock('./wizardContent.store', () => ({
    onWizardPersistedContentSet: (callback: (content: Content) => void) => {
        mocks.persistedCallback.current = callback;
        return () => {
            mocks.persistedCallback.current = null;
        };
    },
    applyServerSidePersistedContent: mocks.applyServerSidePersistedContent,
    applyWorkflowFromServer: mocks.applyWorkflowFromServer,
    $wizardPersistedWorkflowState: { get: () => mocks.persistedWorkflowState.current },
    setWizardReadOnly: mocks.setWizardReadOnly,
}));

vi.mock('../../../../app/util/ContentHelper', () => ({ ContentHelper: { isAnyPrincipalAllowed: mocks.canModify } }));
vi.mock('@enonic/lib-admin-ui/auth/AuthHelper', () => ({ AuthHelper: { getPrincipalsKeys: () => [] } }));

vi.mock('./wizardMixinData.store', () => ({
    resetMixinChangedPaths: vi.fn(),
}));

vi.mock('../../../entities/content/api/content.api', () => ({
    fetchContentById: mocks.fetchContentById,
}));

vi.mock('../../../shared/notifications', () => ({
    handleError: vi.fn(),
    notifyInfo: vi.fn(),
}));

vi.mock('../../../shared/i18n', () => ({
    i18n: (key: string) => key,
}));

function summary({
    id = CONTENT_ID,
    modifiedMs,
    workflowState,
}: {
    id?: string;
    modifiedMs: number;
    workflowState?: WorkflowState | null;
}): ContentSummary {
    return {
        getContentId: () => new ContentId(id),
        getModifiedTime: () => new Date(modifiedMs),
        getWorkflow: () => (workflowState == null ? undefined : { getState: () => workflowState }),
    } as unknown as ContentSummary;
}

function setWizardContent(modifiedMs: number, workflowState: WorkflowState): void {
    mocks.persistedWorkflowState.current = workflowState;
    mocks.persistedCallback.current?.({
        getContentId: () => new ContentId(CONTENT_ID),
        getModifiedTime: () => new Date(modifiedMs),
    } as unknown as Content);
}

describe('wizardContentSync.service', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        initWizardContentSyncService();
        setWizardContent(BASE_MODIFIED_MS, WorkflowState.IN_PROGRESS);
    });

    afterEach(() => {
        cleanupWizardContentSyncService();
        vi.restoreAllMocks();
    });

    it('reconciles missed updates and checks permissions after re-authentication', async () => {
        const content = {
            getModifiedTime: () => new Date(BASE_MODIFIED_MS + 1000),
            isDataInherited: () => false,
            getPermissions: () => ({}),
        } as unknown as Content;
        mocks.fetchContentById.mockReturnValue(okAsync(content));
        mocks.canModify.mockReturnValueOnce(false);

        await refreshWizardAfterSessionRecovery();

        expect(mocks.applyServerSidePersistedContent).toHaveBeenCalledWith(content);
        expect(mocks.setWizardReadOnly).toHaveBeenCalledWith(true);
    });

    it('does not replace a completed save with an older recovery response', async () => {
        const older = summary({ modifiedMs: BASE_MODIFIED_MS }) as Content;
        const saved = summary({ modifiedMs: BASE_MODIFIED_MS + 1000 }) as Content;
        let resolve: (value: unknown) => void;
        mocks.fetchContentById.mockReturnValue(new Promise((done) => (resolve = done)));

        const recovery = refreshWizardAfterSessionRecovery();
        applyOwnContentUpdate(saved);
        resolve(ok(older));
        await recovery;

        expect(mocks.applyServerSidePersistedContent).toHaveBeenCalledExactlyOnceWith(saved);
        expect(mocks.setWizardReadOnly).not.toHaveBeenCalled();
    });

    it('keeps the draft read-only and reports an unavailable item during recovery', async () => {
        const error = new Error('Access denied');
        mocks.fetchContentById.mockReturnValue(errAsync(error));

        await expect(refreshWizardAfterSessionRecovery()).rejects.toBe(error);

        expect(mocks.setWizardReadOnly).toHaveBeenCalledWith(true);
        expect(mocks.applyServerSidePersistedContent).not.toHaveBeenCalled();
    });

    it('ignores an echo event whose modifiedTime matches the wizard baseline', () => {
        emitContentUpdated([summary({ modifiedMs: BASE_MODIFIED_MS, workflowState: WorkflowState.IN_PROGRESS })]);

        expect(mocks.applyWorkflowFromServer).not.toHaveBeenCalled();
        expect(mocks.fetchContentById).not.toHaveBeenCalled();
    });

    it('applies the new workflow state from an echo event that only changed workflow', () => {
        emitContentUpdated([summary({ modifiedMs: BASE_MODIFIED_MS, workflowState: WorkflowState.READY })]);

        expect(mocks.applyWorkflowFromServer).toHaveBeenCalledTimes(1);
        expect(mocks.applyWorkflowFromServer).toHaveBeenCalledWith(WorkflowState.READY);
        expect(mocks.fetchContentById).not.toHaveBeenCalled();
    });

    it('ignores a strictly-older echo so a late in-progress event cannot revert mark-as-ready', () => {
        // Mark-as-ready saved READY at a newer modifiedTime.
        setWizardContent(BASE_MODIFIED_MS + 1_000, WorkflowState.READY);

        // A late echo from the earlier in-progress save arrives with an older modifiedTime.
        emitContentUpdated([summary({ modifiedMs: BASE_MODIFIED_MS, workflowState: WorkflowState.IN_PROGRESS })]);

        expect(mocks.applyWorkflowFromServer).not.toHaveBeenCalled();
        expect(mocks.fetchContentById).not.toHaveBeenCalled();
    });

    it('ignores an echo event whose workflow matches the wizard state', () => {
        setWizardContent(BASE_MODIFIED_MS, WorkflowState.READY);

        emitContentUpdated([summary({ modifiedMs: BASE_MODIFIED_MS, workflowState: WorkflowState.READY })]);

        expect(mocks.applyWorkflowFromServer).not.toHaveBeenCalled();
        expect(mocks.fetchContentById).not.toHaveBeenCalled();
    });

    it('fetches and applies full content for a non-echo update', async () => {
        mocks.fetchContentById.mockReturnValue(
            okAsync({
                getModifiedTime: () => new Date(BASE_MODIFIED_MS + 1_000),
            } as unknown as Content),
        );

        emitContentUpdated([summary({ modifiedMs: BASE_MODIFIED_MS + 1_000, workflowState: WorkflowState.READY })]);

        await vi.waitFor(() => expect(mocks.applyServerSidePersistedContent).toHaveBeenCalledTimes(1));
        expect(mocks.applyWorkflowFromServer).not.toHaveBeenCalled();
    });

    it('treats the echo from a recorded own change (e.g. localize) as an echo, not a server update', () => {
        const localizedMs = BASE_MODIFIED_MS + 1_000;

        recordOwnContentModification(summary({ modifiedMs: localizedMs }));

        emitContentUpdated([summary({ modifiedMs: localizedMs, workflowState: WorkflowState.IN_PROGRESS })]);

        expect(mocks.fetchContentById).not.toHaveBeenCalled();
        expect(mocks.applyServerSidePersistedContent).not.toHaveBeenCalled();
    });

    it('merges an own content update without a server-update notice and treats its echo as own', () => {
        const updatedMs = BASE_MODIFIED_MS + 1_000;

        applyOwnContentUpdate({
            getContentId: () => new ContentId(CONTENT_ID),
            getModifiedTime: () => new Date(updatedMs),
        } as unknown as Content);

        expect(mocks.applyServerSidePersistedContent).toHaveBeenCalledTimes(1);
        expect(notifyInfo).not.toHaveBeenCalled();

        emitContentUpdated([summary({ modifiedMs: updatedMs, workflowState: WorkflowState.IN_PROGRESS })]);

        expect(mocks.fetchContentById).not.toHaveBeenCalled();
    });

    it('ignores events for other content', () => {
        emitContentUpdated([
            summary({ id: 'other', modifiedMs: BASE_MODIFIED_MS, workflowState: WorkflowState.READY }),
        ]);

        expect(mocks.applyWorkflowFromServer).not.toHaveBeenCalled();
        expect(mocks.fetchContentById).not.toHaveBeenCalled();
    });
});
