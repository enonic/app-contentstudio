import { act, cleanup, renderHook, waitFor } from '@testing-library/preact';
import { errAsync, okAsync } from 'neverthrow';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ContentId } from '../../../../../app/content/ContentId';
import { type ContentSummary, ContentSummaryBuilder } from '../../../../../app/content/ContentSummary';
import type { ApplicationChange, ApplicationEventKind } from '../../../../entities/application';
import { toLegacyContentTypeName } from '../../../../shared/lib/cms/schema/legacy';
import { useImportBlocked } from './useImportBlocked';

const APP_KEY = 'com.example.app';

const mocks = vi.hoisted(() => ({
    fetchAllowsChildContent: vi.fn(),
    clearAllowsChildContentCache: vi.fn(),
    unsubscribe: vi.fn(),
    applicationHandler: undefined as ((change: ApplicationChange) => void) | undefined,
}));

vi.mock('../../../../entities/schema', () => ({
    fetchAllowsChildContent: mocks.fetchAllowsChildContent,
    clearAllowsChildContentCache: mocks.clearAllowsChildContentCache,
}));

vi.mock('../../../../entities/application', () => ({
    onApplicationEvent: (handler: (change: ApplicationChange) => void) => {
        mocks.applicationHandler = handler;
        return mocks.unsubscribe;
    },
}));

const content: ContentSummary = new ContentSummaryBuilder()
    .setId('id')
    .setContentId(new ContentId('id'))
    .setType(toLegacyContentTypeName(`${APP_KEY}:leaf`))
    .build();

const fireApplicationEvent = async (kind: ApplicationEventKind): Promise<void> => {
    await act(async () => mocks.applicationHandler?.({ applicationKey: APP_KEY, kind }));
};

describe('useImportBlocked', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mocks.fetchAllowsChildContent.mockReturnValue(okAsync(false));
    });

    afterEach(() => {
        cleanup();
    });

    it.each<ApplicationEventKind>(['started', 'updated'])(
        'should check the same type again when an application is %s',
        async (kind) => {
            const { result } = renderHook(() => useImportBlocked(content));
            await waitFor(() => expect(result.current).toBe(true));

            mocks.fetchAllowsChildContent.mockReturnValue(okAsync(true));
            await fireApplicationEvent(kind);
            await waitFor(() => expect(result.current).toBe(false));
            expect(mocks.clearAllowsChildContentCache).toHaveBeenCalledTimes(1);

            mocks.fetchAllowsChildContent.mockReturnValue(okAsync(false));
            await fireApplicationEvent(kind);
            await waitFor(() => expect(result.current).toBe(true));
        },
    );

    it('should not check again on installation progress', async () => {
        const { result } = renderHook(() => useImportBlocked(content));
        await waitFor(() => expect(result.current).toBe(true));

        await fireApplicationEvent('progress');

        expect(mocks.fetchAllowsChildContent).toHaveBeenCalledTimes(1);
    });

    it('should keep the last answer when the repeated check fails', async () => {
        const { result } = renderHook(() => useImportBlocked(content));
        await waitFor(() => expect(result.current).toBe(true));

        mocks.fetchAllowsChildContent.mockReturnValue(errAsync(new Error('Not found')));
        await fireApplicationEvent('updated');

        expect(mocks.fetchAllowsChildContent).toHaveBeenCalledTimes(2);
        expect(result.current).toBe(true);
    });

    it('should stop listening to application events on unmount', () => {
        const { unmount } = renderHook(() => useImportBlocked(content));

        unmount();

        expect(mocks.unsubscribe).toHaveBeenCalledTimes(1);
    });
});
