import { handleError, notifyInfo } from '../../../shared/notifications';
import { i18n } from '../../../shared/i18n';
import type { Content } from '../../../../app/content/Content';
import type { ContentId } from '../../../../app/content/ContentId';
import type { ContentSummary } from '../../../../app/content/ContentSummary';
import { fetchContentById } from '../../../entities/content/api/content.api';
import { $contentRenamed, $contentUpdated } from '../../../shared/socket/socket.store';
import {
    $wizardPersistedWorkflowState,
    applyWorkflowFromServer,
    applyServerSidePersistedContent,
    onWizardPersistedContentSet,
} from './wizardContent.store';
import { resetMixinChangedPaths } from './wizardMixinData.store';
import { setWizardReadOnly } from './wizardContent.store';
import { ContentHelper } from '../../../../app/util/ContentHelper';
import { AuthHelper } from '@enonic/lib-admin-ui/auth/AuthHelper';
import { Permission } from '../../../shared/lib/cms/permissions/Permission';

//
// * State
//

let unsubscribePersistedContent: (() => void) | null = null;
const unsubscribeSocketListeners: (() => void)[] = [];

let wizardContentId: ContentId | null = null;
let lastKnownModifiedTimeMs: number | null = null;
let pendingFetchToken = 0;

//
// * Private
//

function applyContentToStores(content: Content): void {
    const { syncedMixinNames } = applyServerSidePersistedContent(content);

    // Per-mixin changedPaths live outside the wizard store.
    for (const name of syncedMixinNames) {
        resetMixinChangedPaths(name);
    }
}

function findMatchingSummary(contents: readonly ContentSummary[] | undefined): ContentSummary | null {
    if (!wizardContentId || !contents?.length) {
        return null;
    }

    return contents.find((summary) => wizardContentId?.equals(summary.getContentId())) ?? null;
}

function getModifiedTimeMs(content: Content | ContentSummary | null | undefined): number | null {
    const modifiedTime = content?.getModifiedTime();
    return modifiedTime ? modifiedTime.getTime() : null;
}

function isStaleModifiedTime(modifiedMs: number | null): boolean {
    return modifiedMs != null && lastKnownModifiedTimeMs != null && modifiedMs < lastKnownModifiedTimeMs;
}

async function fetchAndApply(contentId: ContentId): Promise<void> {
    const token = ++pendingFetchToken;

    const result = await fetchContentById(contentId.toString());

    if (token !== pendingFetchToken) return;

    if (result.isErr()) {
        handleError(result.error);
        return;
    }

    const content = result.value;

    // Own save may have completed during the await — its modifiedTime would
    // already be recorded. A stale fetch must not roll the form back.
    const fetchedMs = getModifiedTimeMs(content);
    if (isStaleModifiedTime(fetchedMs)) {
        return;
    }

    applyContentToStores(content);
    notifyInfo(i18n('notify.wizard.serverUpdate'));
    lastKnownModifiedTimeMs = fetchedMs;
}

function handleSummaryEvent(contents: readonly ContentSummary[] | undefined): void {
    const summary = findMatchingSummary(contents);
    if (summary == null) return;

    const summaryModifiedMs = getModifiedTimeMs(summary);
    const isEcho =
        summaryModifiedMs != null && lastKnownModifiedTimeMs != null && summaryModifiedMs <= lastKnownModifiedTimeMs;

    if (isEcho) {
        // A strictly-older echo is stale — ignore it. Applying its outdated workflow
        // would roll back a newer state, e.g. revert READY to IN_PROGRESS after
        // mark-as-ready when the earlier in-progress save's event arrives late.
        if (summaryModifiedMs < lastKnownModifiedTimeMs) {
            return;
        }
        const summaryWorkflowState = summary.getWorkflow()?.getState() ?? null;
        if (summaryWorkflowState !== $wizardPersistedWorkflowState.get()) {
            applyWorkflowFromServer(summaryWorkflowState);
        }
        return;
    }

    void fetchAndApply(summary.getContentId());
}

//
// * Public API
//

/** Reconciles missed server updates while retaining dirty draft sections after sign-in. */
export async function refreshWizardAfterSessionRecovery(): Promise<void> {
    if (!wizardContentId) {
        return;
    }
    const token = ++pendingFetchToken;
    const result = await fetchContentById(wizardContentId.toString());
    if (token !== pendingFetchToken) {
        return;
    }
    if (result.isErr()) {
        setWizardReadOnly(true);
        throw result.error;
    }
    const content = result.value;
    if (isStaleModifiedTime(getModifiedTimeMs(content))) {
        return;
    }
    applyOwnContentUpdate(content);
    setWizardReadOnly(
        content.isDataInherited() ||
            !ContentHelper.isAnyPrincipalAllowed(
                content.getPermissions(),
                AuthHelper.getPrincipalsKeys(),
                Permission.MODIFY,
            ),
    );
}

export function applyOwnContentUpdate(content: Content): void {
    applyContentToStores(content);
    recordOwnContentModification(content);
}

export function recordOwnContentModification(content: Content | ContentSummary | null | undefined): void {
    const modifiedMs = getModifiedTimeMs(content);
    if (modifiedMs == null) return;

    if (lastKnownModifiedTimeMs == null || modifiedMs > lastKnownModifiedTimeMs) {
        lastKnownModifiedTimeMs = modifiedMs;
    }
}

// nanostores subscribe() fires once synchronously with the current value; drop
// that replay so we don't act on an event from before the wizard opened.
function subscribeFresh<T>(
    atom: { subscribe: (cb: (value: T) => void) => () => void },
    handler: (value: T) => void,
): () => void {
    let primed = false;
    return atom.subscribe((value) => {
        if (!primed) {
            primed = true;
            return;
        }
        handler(value);
    });
}

export function initWizardContentSyncService(): void {
    cleanupWizardContentSyncService();

    unsubscribePersistedContent = onWizardPersistedContentSet((content: Content) => {
        wizardContentId = content.getContentId();
        lastKnownModifiedTimeMs = getModifiedTimeMs(content);
    });

    unsubscribeSocketListeners.push(
        subscribeFresh($contentUpdated, (event) => handleSummaryEvent(event?.data)),
        subscribeFresh($contentRenamed, (event) => handleSummaryEvent(event?.data?.items)),
    );
}

export function cleanupWizardContentSyncService(): void {
    unsubscribePersistedContent?.();
    unsubscribePersistedContent = null;

    while (unsubscribeSocketListeners.length > 0) {
        const unsubscribe = unsubscribeSocketListeners.pop();
        unsubscribe?.();
    }

    wizardContentId = null;
    lastKnownModifiedTimeMs = null;
    pendingFetchToken += 1;
}
