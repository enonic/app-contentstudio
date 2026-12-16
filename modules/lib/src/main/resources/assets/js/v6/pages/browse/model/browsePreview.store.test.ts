import { type Extension } from '@enonic/lib-admin-ui/extension/Extension';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { type ContentSummaryAndCompareStatus } from '../../../../app/content/ContentSummaryAndCompareStatus';
import { type PreviewResult } from '../../../widgets/preview-panel/model/previewResolution.types';

type ItemFields = { id: string; displayName?: string; modifiedTime?: number };

const mocks = vi.hoisted(() => ({
    currentItems: [] as unknown[],
    settled: undefined as unknown,
    requestPreview: vi.fn(),
    clearPreview: vi.fn(),
    revealContentByPath: vi.fn(),
}));

vi.mock('../../../entities/content', () => ({
    getCurrentItemsAsCSCS: () => mocks.currentItems,
    revealContentByPath: mocks.revealContentByPath,
}));

vi.mock('../../../entities/project', () => ({
    getActiveProjectName: () => 'my-project',
}));

vi.mock('../../../widgets/inspectors/model/liveViewWidgets.store', async () => {
    const { atom } = await import('nanostores');
    return {
        $activeWidget: atom(undefined),
        getPreviewCandidates: (extension: unknown) => ({ auto: false, extensions: [extension] }),
    };
});

vi.mock('../../../../app/action/PreviewActionHelper', () => ({
    PreviewActionHelper: class {
        getUrl(summary: ItemFields): string {
            return `/preview/${summary.id}?cb=1`;
        }
    },
}));

vi.mock('../../../../app/content/ContentSummaryAndCompareStatusHelper', () => ({
    ContentSummaryAndCompareStatusHelper: {
        diff: (a: { fields: ItemFields }, b: { fields: ItemFields }) => ({
            contentSummary: { displayName: a.fields.displayName !== b.fields.displayName || undefined },
        }),
    },
}));

vi.mock('../../../widgets/preview-panel/model/previewResolution.store', async () => {
    const { map } = await import('nanostores');
    const isFrameRenderable = (result: PreviewResult | undefined): boolean =>
        result?.kind === 'ready' && result.showFrame;
    return {
        $previewResolution: map({ request: undefined, pending: false, result: undefined }),
        requestPreview: mocks.requestPreview,
        clearPreview: mocks.clearPreview,
        isFrameRenderable,
        whenPreviewSettled: () => Promise.resolve(mocks.settled),
    };
});

import { $activeWidget } from '../../../widgets/inspectors/model/liveViewWidgets.store';
import {
    $browsePreviewItem,
    $browsePreviewView,
    $isBrowsePreviewLoading,
    markBrowsePreviewFrameLoaded,
    refreshBrowsePreview,
    renderBrowsePreviewWith,
    resetBrowsePreview,
    selectBrowsePreviewPath,
    skipNextBrowsePreviewUpdate,
    syncBrowsePreviewLoading,
    updateBrowsePreview,
} from './browsePreview.store';
import { $previewResolution } from '../../../widgets/preview-panel/model/previewResolution.store';

const SET_ITEM_DELAY_MS = 300;

function createExtension(key: string): Extension {
    return {
        getDescriptorKey: () => ({ getName: () => key, toString: () => key }),
    } as unknown as Extension;
}

function createItem(fields: ItemFields): ContentSummaryAndCompareStatus {
    const item = {
        fields,
        getId: () => fields.id,
        hasContentSummary: () => true,
        getContentSummary: () => ({ ...fields, getId: () => fields.id }),
        clone: () => createItem({ ...fields }),
        equals: (other: { fields: ItemFields }) => JSON.stringify(other.fields) === JSON.stringify(fields),
    };
    return item as unknown as ContentSummaryAndCompareStatus;
}

function select(fields?: ItemFields): void {
    mocks.currentItems = fields ? [createItem(fields)] : [];
    updateBrowsePreview();
}

const flush = (): Promise<void> => vi.advanceTimersByTimeAsync(0).then(() => undefined);

const base = { showFrame: true, data: {}, hasControllers: false, hasPage: false };

function ready(requestId: number): PreviewResult {
    return { ...base, requestId, kind: 'ready', extension: media, frameUrl: '/frame', mediaType: 'text' };
}

function createRequest(id: number, showFrame = true) {
    return { id, candidates: [], auto: false, showFrame };
}

function setResolution(state: { request?: unknown; pending: boolean; result?: PreviewResult }): void {
    // @ts-expect-error - The mocked store takes a partial request.
    $previewResolution.set({ request: undefined, result: undefined, ...state });
    syncBrowsePreviewLoading($previewResolution.get());
}

const media = createExtension('media');
const site = createExtension('site');

describe('browsePreview.store', () => {
    beforeEach(() => {
        vi.useFakeTimers();
        // @ts-expect-error - The mocked store is a writable atom.
        $activeWidget.set(media);
        mocks.settled = undefined;
    });

    afterEach(() => {
        resetBrowsePreview();
        setResolution({ pending: false });
        vi.clearAllMocks();
        vi.restoreAllMocks();
        vi.useRealTimers();
    });

    describe('selection', () => {
        it('should request the preview of the first item immediately', async () => {
            select({ id: 'a' });
            await flush();

            expect(mocks.requestPreview).toHaveBeenCalledTimes(1);
            expect(mocks.requestPreview.mock.calls[0][0]).toMatchObject({
                auto: false,
                showFrame: true,
                candidates: [{ extension: media, url: '/preview/a?cb=1&auto=false' }],
            });
            expect($browsePreviewItem.get()?.getId()).toBe('a');
        });

        it('should take the last of the selected items', async () => {
            mocks.currentItems = [createItem({ id: 'a' }), createItem({ id: 'b' })];
            updateBrowsePreview();
            await flush();

            expect($browsePreviewItem.get()?.getId()).toBe('b');
        });

        it('should drop an item that is equal to the requested one', async () => {
            select({ id: 'a' });
            await flush();
            select({ id: 'a' });
            await vi.advanceTimersByTimeAsync(SET_ITEM_DELAY_MS);

            expect(mocks.requestPreview).toHaveBeenCalledTimes(1);
        });

        it('should request only the last item of a quick series, after the delay', async () => {
            select({ id: 'a' });
            await flush();
            select({ id: 'b' });
            select({ id: 'c' });

            await vi.advanceTimersByTimeAsync(SET_ITEM_DELAY_MS - 1);
            expect(mocks.requestPreview).toHaveBeenCalledTimes(1);
            expect($browsePreviewItem.get()?.getId()).toBe('a');

            await vi.advanceTimersByTimeAsync(1);
            expect(mocks.requestPreview).toHaveBeenCalledTimes(2);
            expect($browsePreviewItem.get()?.getId()).toBe('c');
        });

        it('should clear the preview and the toolbar item without a selection', async () => {
            select({ id: 'a' });
            await flush();

            select();

            expect($browsePreviewItem.get()).toBeUndefined();
            expect(mocks.clearPreview).toHaveBeenCalled();
        });

        it('should clear the preview when no extension is active', async () => {
            // @ts-expect-error - The mocked store is a writable atom.
            $activeWidget.set(undefined);

            select({ id: 'a' });
            await flush();

            expect(mocks.requestPreview).not.toHaveBeenCalled();
            expect(mocks.clearPreview).toHaveBeenCalled();
        });
    });

    describe('update rule', () => {
        beforeEach(async () => {
            select({ id: 'a', displayName: 'A' });
            await vi.advanceTimersByTimeAsync(SET_ITEM_DELAY_MS);
            mocks.requestPreview.mockClear();
        });

        it('should request the preview when a tracked field of the same content changed', async () => {
            select({ id: 'a', displayName: 'B' });
            await flush();

            expect(mocks.requestPreview).toHaveBeenCalledTimes(1);
        });

        it('should request the preview of unchanged content when the current preview is renderable', async () => {
            mocks.settled = ready(1);

            select({ id: 'a', displayName: 'A', modifiedTime: 2 });
            await flush();

            expect(mocks.requestPreview).toHaveBeenCalledTimes(1);
        });

        it('should not request the preview of unchanged content when the current preview is not renderable', async () => {
            mocks.settled = { ...base, requestId: 1, kind: 'rejected', status: 404 };

            select({ id: 'a', displayName: 'A', modifiedTime: 2 });
            await flush();

            expect(mocks.requestPreview).not.toHaveBeenCalled();
            expect($browsePreviewItem.get()).toMatchObject({ fields: { modifiedTime: 2 } });
        });

        it('should skip one update after a navigation inside the frame', async () => {
            skipNextBrowsePreviewUpdate();

            select({ id: 'b' });
            await flush();
            expect(mocks.requestPreview).not.toHaveBeenCalled();
            expect($browsePreviewItem.get()?.getId()).toBe('b');

            await vi.advanceTimersByTimeAsync(SET_ITEM_DELAY_MS);
            select({ id: 'c' });
            await flush();
            expect(mocks.requestPreview).toHaveBeenCalledTimes(1);
        });
    });

    describe('refresh', () => {
        it('should request the preview of the shown item again', async () => {
            select({ id: 'a' });
            await flush();

            refreshBrowsePreview();

            expect(mocks.requestPreview).toHaveBeenCalledTimes(2);
        });

        it('should do nothing without a shown item', () => {
            refreshBrowsePreview();

            expect(mocks.requestPreview).not.toHaveBeenCalled();
        });
    });

    describe('extension change', () => {
        it('should request the preview of the last rendered content with the new extension', async () => {
            select({ id: 'a' });
            await flush();

            renderBrowsePreviewWith(site);

            expect(mocks.requestPreview).toHaveBeenCalledTimes(2);
            expect(mocks.requestPreview.mock.calls[1][0]).toMatchObject({ candidates: [{ extension: site }] });
        });

        it('should skip the extension that rendered the content last', async () => {
            select({ id: 'a' });
            await flush();

            renderBrowsePreviewWith(media);

            expect(mocks.requestPreview).toHaveBeenCalledTimes(1);
        });

        it('should do nothing before the first render', () => {
            renderBrowsePreviewWith(site);

            expect(mocks.requestPreview).not.toHaveBeenCalled();
        });
    });

    describe('navigation inside the frame', () => {
        it('should reveal the content path and skip the next update', async () => {
            selectBrowsePreviewPath('/admin/site/inline/my-project/draft/site/page');

            expect(mocks.revealContentByPath).toHaveBeenCalledWith('/site/page', expect.anything());

            mocks.revealContentByPath.mock.calls[0][1].onBeforeSelect('b');
            select({ id: 'b' });
            await flush();

            expect(mocks.requestPreview).not.toHaveBeenCalled();
        });
    });

    describe('view', () => {
        it('should be empty without a result', () => {
            expect($browsePreviewView.get()).toEqual({ kind: 'empty' });
        });

        it('should show the frame of a ready result', () => {
            setResolution({ pending: false, result: ready(1) });

            expect($browsePreviewView.get()).toEqual({ kind: 'frame', requestId: 1, url: '/frame', mediaType: 'text' });
        });

        it('should show the messages of a rejected result', () => {
            setResolution({
                pending: false,
                result: { ...base, data: { messages: ['No page'] }, requestId: 1, kind: 'rejected', status: 404 },
            });

            expect($browsePreviewView.get()).toEqual({ kind: 'message', reason: 'missing', messages: ['No page'] });
        });
    });

    describe('loading', () => {
        it('should start with a pending request and end when the frame loaded', () => {
            setResolution({ request: createRequest(1), pending: true });
            expect($isBrowsePreviewLoading.get()).toBe(true);

            setResolution({ request: createRequest(1), pending: false, result: ready(1) });
            expect($isBrowsePreviewLoading.get()).toBe(true);

            markBrowsePreviewFrameLoaded();
            expect($isBrowsePreviewLoading.get()).toBe(false);
        });

        it('should not end on a late load of an earlier request', () => {
            setResolution({ request: createRequest(1), pending: false, result: ready(1) });
            setResolution({ request: createRequest(2), pending: true, result: ready(1) });

            markBrowsePreviewFrameLoaded();

            expect($isBrowsePreviewLoading.get()).toBe(true);
        });

        it('should end when the request fails', () => {
            setResolution({ request: createRequest(1), pending: true });

            setResolution({
                request: createRequest(1),
                pending: false,
                result: { ...base, requestId: 1, kind: 'error' },
            });

            expect($isBrowsePreviewLoading.get()).toBe(false);
        });

        it('should end when the preview is cleared', () => {
            setResolution({ request: createRequest(1), pending: true });

            setResolution({ pending: false });

            expect($isBrowsePreviewLoading.get()).toBe(false);
        });

        it('should not start over the empty view once a result was applied', () => {
            setResolution({ request: createRequest(1), pending: false, result: ready(1) });
            markBrowsePreviewFrameLoaded();
            setResolution({ pending: false });

            setResolution({ request: createRequest(2), pending: true });

            expect($isBrowsePreviewLoading.get()).toBe(false);
        });
    });
});
