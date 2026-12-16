import { type Extension } from '@enonic/lib-admin-ui/extension/Extension';
import { atom, computed, type StoreValue } from 'nanostores';
import { PreviewActionHelper } from '../../../../app/action/PreviewActionHelper';
import { type ContentSummary } from '../../../../app/content/ContentSummary';
import { type ContentSummaryAndCompareStatus } from '../../../../app/content/ContentSummaryAndCompareStatus';
import { ContentSummaryAndCompareStatusHelper } from '../../../../app/content/ContentSummaryAndCompareStatusHelper';
import { RenderingMode } from '../../../../app/rendering/RenderingMode';
import { getCurrentItemsAsCSCS, revealContentByPath } from '../../../entities/content';
import { getActiveProjectName } from '../../../entities/project';
import { createRunOnceAndDebounce } from '../../../shared/lib/timing/createRunOnceAndDebounce';
import { $activeWidget, getPreviewCandidates } from '../../../widgets/inspectors/model/liveViewWidgets.store';
import { describePreviewFailure } from '../../../widgets/preview-panel/model/previewFailure';
import { toContentPath } from '../../../widgets/preview-panel/model/previewPath';
import { buildPreviewRequest, getPreviewRenderKey } from '../../../widgets/preview-panel/model/previewRequest';
import {
    $previewResolution,
    clearPreview,
    isFrameRenderable,
    requestPreview,
    whenPreviewSettled,
} from '../../../widgets/preview-panel/model/previewResolution.store';

const SET_ITEM_DELAY_MS = 300;

export type BrowsePreviewView =
    | { kind: 'empty' }
    | { kind: 'frame'; requestId: number; url: string; mediaType: string }
    | { kind: 'message'; reason: 'failed' | 'missing'; messages?: string[] };

const EMPTY_VIEW: BrowsePreviewView = { kind: 'empty' };

// The item the toolbar shows. It changes together with the preview, not with the selection.
export const $browsePreviewItem = atom<ContentSummaryAndCompareStatus | undefined>(undefined);

// The frame reports the end of loading itself, so this is not a part of the view.
export const $isBrowsePreviewLoading = atom<boolean>(false);

export const $browsePreviewView = computed($previewResolution, ({ result }): BrowsePreviewView => {
    if (result == null) return EMPTY_VIEW;

    if (result.kind === 'ready') {
        return { kind: 'frame', requestId: result.requestId, url: result.frameUrl, mediaType: result.mediaType };
    }

    const failure = describePreviewFailure(result);
    if (failure.kind === 'empty') return EMPTY_VIEW;

    return { kind: 'message', reason: failure.kind, messages: failure.messages };
});

// The item the selection asked for last; the preview follows it after the delay.
let requestedItem: ContentSummaryAndCompareStatus | undefined;
let shownItem: ContentSummaryAndCompareStatus | undefined;
let renderedSummary: ContentSummary | undefined;
let lastRenderKey: string | undefined;
let isNextUpdateSkipped = false;
let shownRequestId: number | undefined;
let appliedRequestId: number | undefined;
let previewHelper: PreviewActionHelper | undefined;

const setItemDebounced = createRunOnceAndDebounce((item: ContentSummaryAndCompareStatus) => {
    void setItem(item);
}, SET_ITEM_DELAY_MS);

//
// * Commands
//

export function updateBrowsePreview(): void {
    const current = getCurrentItemsAsCSCS().at(-1);
    const item = current?.hasContentSummary() ? current.clone() : undefined;

    if (item == null) {
        clearItem();
        return;
    }

    if (requestedItem?.equals(item)) return;

    requestedItem = item;
    setItemDebounced(item);
}

export function refreshBrowsePreview(): void {
    if (shownItem != null) {
        render(shownItem.getContentSummary(), $activeWidget.get());
    }
}

export function renderBrowsePreviewWith(extension: Extension | undefined): void {
    if (renderedSummary == null) return;
    if (getPreviewRenderKey(renderedSummary, extension) === lastRenderKey) return;

    render(renderedSummary, extension);
}

// One-time: the frame already shows the content that the next selection change asks for.
export function skipNextBrowsePreviewUpdate(): void {
    isNextUpdateSkipped = true;
}

// A link inside the frame opened another content: select it in the tree, without loading the frame again.
export function selectBrowsePreviewPath(previewPath: string): void {
    const path = toContentPath(previewPath, getActiveProjectName());
    if (!path) return;

    void revealContentByPath(path, { onBeforeSelect: () => skipNextBrowsePreviewUpdate() });
}

export function markBrowsePreviewFrameLoaded(): void {
    if ($browsePreviewView.get().kind === 'empty') return;

    // A late load of the previous page must not end the loading of a newer request.
    if (!$previewResolution.get().pending) {
        $isBrowsePreviewLoading.set(false);
    }
}

export function syncBrowsePreviewLoading({ request, pending, result }: StoreValue<typeof $previewResolution>): void {
    if (pending) {
        if (request == null || request.id === shownRequestId) return;
        shownRequestId = request.id;

        const isEmptyAfterResult = appliedRequestId != null && $browsePreviewView.get().kind === 'empty';
        if (request.showFrame && !isEmptyAfterResult) {
            $isBrowsePreviewLoading.set(true);
        }
        return;
    }

    if (result == null) {
        $isBrowsePreviewLoading.set(false);
        return;
    }

    if (result.requestId === appliedRequestId) return;
    appliedRequestId = result.requestId;

    if (result.kind !== 'ready' || !result.showFrame) {
        $isBrowsePreviewLoading.set(false);
    }
}

export function resetBrowsePreview(): void {
    setItemDebounced.cancel();
    clearItem();
    renderedSummary = undefined;
    lastRenderKey = undefined;
    isNextUpdateSkipped = false;
    shownRequestId = undefined;
    appliedRequestId = undefined;
    $isBrowsePreviewLoading.set(false);
}

//
// * Internal
//

function clearItem(): void {
    requestedItem = undefined;
    shownItem = undefined;
    $browsePreviewItem.set(undefined);
    clearPreview();
}

async function setItem(item: ContentSummaryAndCompareStatus): Promise<void> {
    $browsePreviewItem.set(item);

    const isUpdateNeeded = await isPreviewUpdateNeeded(item);
    // ! Assigned only after the check, which compares the item with the shown one.
    shownItem = item;

    if (isUpdateNeeded) {
        render(item.getContentSummary(), $activeWidget.get());
    }
}

async function isPreviewUpdateNeeded(item: ContentSummaryAndCompareStatus): Promise<boolean> {
    if (isNextUpdateSkipped) {
        isNextUpdateSkipped = false;
        return false;
    }

    if (shownItem == null || item.getId() !== shownItem.getId() || isItemChanged(item, shownItem)) return true;

    return isFrameRenderable(await whenPreviewSettled());
}

function isItemChanged(item: ContentSummaryAndCompareStatus, other: ContentSummaryAndCompareStatus): boolean {
    const diff = ContentSummaryAndCompareStatusHelper.diff(item, other).contentSummary;

    return !!diff?.page || !!diff?.path || !!diff?.displayName || !!diff?.name || !!diff?.inherit;
}

function render(summary: ContentSummary | undefined, extension: Extension | undefined): void {
    if (extension == null || summary == null) {
        clearPreview();
        return;
    }

    renderedSummary = summary;
    lastRenderKey = getPreviewRenderKey(summary, extension);
    previewHelper ??= new PreviewActionHelper();

    requestPreview(
        buildPreviewRequest({
            summary,
            ...getPreviewCandidates(extension),
            mode: RenderingMode.INLINE,
            showFrame: true,
            helper: previewHelper,
        }),
    );
}
