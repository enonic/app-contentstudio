import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ContentSummaryAndCompareStatus } from '../../../../app/content/ContentSummaryAndCompareStatus';
import type { Issue } from '../../../../app/issue/Issue';

type PendingRequest = {
    contentId: string;
    status: number;
    resolve: (issues: Issue[]) => void;
    reject: (error: Error) => void;
};

const mocks = vi.hoisted(() => ({
    requests: [] as PendingRequest[],
    created: [] as (() => void)[],
    updated: [] as (() => void)[],
    handleError: vi.fn(),
    openIssueDialogDetails: vi.fn(),
}));

vi.mock('../../../entities/issue/api/issues.api', async () => {
    const { ResultAsync } = await import('neverthrow');

    return {
        findIssuesByContent: (contentId: string, status: number) =>
            ResultAsync.fromPromise(
                new Promise<Issue[]>((resolve, reject) => {
                    mocks.requests.push({ contentId, status, resolve, reject });
                }),
                (error) => error,
            ),
    };
});

vi.mock('../../../../app/issue/event/IssueServerEventsHandler', () => ({
    IssueServerEventsHandler: {
        getInstance: () => ({
            onIssueCreated: (listener: () => void) => mocks.created.push(listener),
            onIssueUpdated: (listener: () => void) => mocks.updated.push(listener),
            unIssueCreated: (listener: () => void) => {
                mocks.created = mocks.created.filter((current) => current !== listener);
            },
            unIssueUpdated: (listener: () => void) => {
                mocks.updated = mocks.updated.filter((current) => current !== listener);
            },
        }),
    },
}));

vi.mock('../../../shared/notifications', () => ({ handleError: mocks.handleError }));

vi.mock('../../../features/issues/model/issueDialog.store', () => ({
    openIssueDialogDetails: mocks.openIssueDialogDetails,
}));

import { IssueStatus } from '../../../../app/issue/IssueStatus';
import { IssueType } from '../../../shared/lib/cms/issue/IssueType';
import {
    onWizardPublishRequestChecked,
    openWizardPublishRequest,
    unwatchWizardPublishRequest,
    watchWizardPublishRequest,
} from './wizardPublishRequest.service';

const flush = async (): Promise<void> => {
    for (let i = 0; i < 5; i++) {
        await new Promise((resolve) => setTimeout(resolve, 0));
    }
};

const createItem = (id: string): ContentSummaryAndCompareStatus =>
    ({
        id,
        getContentId: () => ({ toString: () => id }),
        equals: (other: { id: string }) => other.id === id,
    }) as unknown as ContentSummaryAndCompareStatus;

const createIssue = (id: string, type: IssueType): Issue =>
    ({
        getId: () => id,
        getType: () => type,
    }) as unknown as Issue;

const fireIssueCreated = (): void => mocks.created.forEach((listener) => listener());

const fireIssueUpdated = (): void => mocks.updated.forEach((listener) => listener());

describe('wizardPublishRequest.service', () => {
    let checked: boolean[];

    beforeEach(() => {
        mocks.requests = [];
        mocks.created = [];
        mocks.updated = [];
        mocks.handleError.mockClear();
        mocks.openIssueDialogDetails.mockClear();
        checked = [];
        onWizardPublishRequestChecked((hasPublishRequest) => checked.push(hasPublishRequest));
    });

    afterEach(() => {
        unwatchWizardPublishRequest();
    });

    it('looks up open issues of the watched content', () => {
        watchWizardPublishRequest(createItem('a'));

        expect(mocks.requests).toHaveLength(1);
        expect(mocks.requests[0].contentId).toBe('a');
        expect(mocks.requests[0].status).toBe(IssueStatus.OPEN);
    });

    it('picks the oldest publish request', async () => {
        watchWizardPublishRequest(createItem('a'));
        mocks.requests[0].resolve([
            createIssue('task', IssueType.STANDARD),
            createIssue('request-new', IssueType.PUBLISH_REQUEST),
            createIssue('request-old', IssueType.PUBLISH_REQUEST),
        ]);
        await flush();

        openWizardPublishRequest();

        expect(checked).toEqual([true]);
        expect(mocks.openIssueDialogDetails).toHaveBeenCalledExactlyOnceWith('request-old');
    });

    it('reports no publish request and opens nothing when there is none', async () => {
        watchWizardPublishRequest(createItem('a'));
        mocks.requests[0].resolve([createIssue('task', IssueType.STANDARD)]);
        await flush();

        openWizardPublishRequest();

        expect(checked).toEqual([false]);
        expect(mocks.openIssueDialogDetails).not.toHaveBeenCalled();
    });

    it('does not look up again for an equal item', async () => {
        watchWizardPublishRequest(createItem('a'));
        mocks.requests[0].resolve([]);
        await flush();

        watchWizardPublishRequest(createItem('a'));

        expect(mocks.requests).toHaveLength(1);
    });

    it('drops a lookup requested while another is running, but keeps the new item', async () => {
        watchWizardPublishRequest(createItem('a'));
        watchWizardPublishRequest(createItem('b'));
        fireIssueCreated();

        expect(mocks.requests).toHaveLength(1);

        mocks.requests[0].resolve([]);
        await flush();
        fireIssueUpdated();

        expect(mocks.requests).toHaveLength(2);
        expect(mocks.requests[1].contentId).toBe('b');
    });

    it('looks up again when an issue is created or updated, and reports every result', async () => {
        watchWizardPublishRequest(createItem('a'));
        mocks.requests[0].resolve([createIssue('request', IssueType.PUBLISH_REQUEST)]);
        await flush();

        fireIssueCreated();
        mocks.requests[1].resolve([createIssue('request', IssueType.PUBLISH_REQUEST)]);
        await flush();

        fireIssueUpdated();
        mocks.requests[2].resolve([]);
        await flush();

        expect(checked).toEqual([true, true, false]);
    });

    it('does not look up on an issue event before content is watched', () => {
        unwatchWizardPublishRequest();

        fireIssueCreated();

        expect(mocks.requests).toHaveLength(0);
    });

    it('keeps the known publish request when a lookup fails', async () => {
        watchWizardPublishRequest(createItem('a'));
        mocks.requests[0].resolve([createIssue('request', IssueType.PUBLISH_REQUEST)]);
        await flush();

        fireIssueCreated();
        const error = new Error('boom');
        mocks.requests[1].reject(error);
        await flush();
        openWizardPublishRequest();

        expect(checked).toEqual([true]);
        expect(mocks.handleError).toHaveBeenCalledExactlyOnceWith(error);
        expect(mocks.openIssueDialogDetails).toHaveBeenCalledExactlyOnceWith('request');

        fireIssueCreated();

        expect(mocks.requests).toHaveLength(3);
    });

    it('keeps looking up after the listener throws', async () => {
        const error = new Error('listener failed');
        onWizardPublishRequestChecked(() => {
            throw error;
        });
        watchWizardPublishRequest(createItem('a'));
        mocks.requests[0].resolve([]);
        await flush();

        fireIssueCreated();

        expect(mocks.handleError).toHaveBeenCalledExactlyOnceWith(error);
        expect(mocks.requests).toHaveLength(2);
    });

    it('ignores a running lookup and issue events after unwatching', async () => {
        watchWizardPublishRequest(createItem('a'));
        unwatchWizardPublishRequest();
        onWizardPublishRequestChecked((hasPublishRequest) => checked.push(hasPublishRequest));

        mocks.requests[0].resolve([createIssue('request', IssueType.PUBLISH_REQUEST)]);
        await flush();
        fireIssueCreated();
        openWizardPublishRequest();

        expect(checked).toEqual([]);
        expect(mocks.requests).toHaveLength(1);
        expect(mocks.openIssueDialogDetails).not.toHaveBeenCalled();
    });
});
