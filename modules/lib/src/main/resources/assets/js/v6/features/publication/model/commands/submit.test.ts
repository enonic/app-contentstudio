import { errAsync, okAsync } from 'neverthrow';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ContentId } from '../../../../../app/content/ContentId';
import type { ContentSummary } from '../../../../../app/content/ContentSummary';
import { IssueType } from '../../../../shared/lib/cms/issue/IssueType';
import { $publicationDialog, INITIAL_PUBLICATION_DIALOG_STATE } from '../publicationDialog.store';
import {
    $isPublicationSubmitAllowed,
    $publicationFields,
    INITIAL_PUBLICATION_FIELDS_STATE,
} from '../publicationFields.store';
import { closePublicationDialog } from './open';
import { publishPublicationItemsNow, submitPublicationDialog } from './submit';

const mocks = vi.hoisted(() => ({
    mockLoad: vi.fn(),
    mockCancelLoad: vi.fn(),
    mockPublishContent: vi.fn(),
    mockCreateIssue: vi.fn(),
    mockTrackTask: vi.fn(),
    mockCleanupTask: vi.fn(),
    mockNotifySuccess: vi.fn(),
    mockNotifyWarning: vi.fn(),
    mockNotifyError: vi.fn(),
    mockCanRequestPublish: vi.fn(),
}));
const { mockLoad, mockCancelLoad, mockPublishContent, mockCreateIssue, mockTrackTask, mockCleanupTask } = mocks;
const { mockNotifySuccess, mockNotifyWarning, mockNotifyError, mockCanRequestPublish } = mocks;

vi.mock('./load', () => ({
    loadPublicationDialogData: mocks.mockLoad,
    cancelPublicationDialogLoad: mocks.mockCancelLoad,
}));

vi.mock('../../../../entities/content/api/publish.api', () => ({ publishContent: mocks.mockPublishContent }));

vi.mock('../../../../entities/issue/api/issues.api', () => ({ createIssue: mocks.mockCreateIssue }));

vi.mock('../../../../entities/task', () => ({ trackTask: mocks.mockTrackTask, cleanupTask: mocks.mockCleanupTask }));

vi.mock('../../../../shared/notifications', () => ({
    notifySuccess: mocks.mockNotifySuccess,
    notifyWarning: mocks.mockNotifyWarning,
    notifyError: mocks.mockNotifyError,
}));

vi.mock('../../../../shared/i18n', () => ({
    i18n: (key: string, ...args: unknown[]) => [key, ...args].join(' '),
}));

vi.mock('../../../../../app/settings/data/project/ProjectHelper', () => ({
    ProjectHelper: { canRequestPublish: mocks.mockCanRequestPublish },
}));

const FROM = new Date('2030-01-01T08:00:00Z');
const TO = new Date('2030-02-01T08:00:00Z');

const createItem = (id: string, name: string): ContentSummary =>
    ({ getContentId: () => new ContentId(id), getDisplayName: () => name }) as unknown as ContentSummary;

const toIds = (...ids: string[]): ContentId[] => ids.map((id) => new ContentId(id));

// A main item and two dependencies, one of them unticked and applied; all with something to
// publish, and nothing in the way.
const setReady = (): void => {
    $publicationDialog.set({
        ...INITIAL_PUBLICATION_DIALOG_STATE,
        open: true,
        step: 'publishing',
        items: [createItem('main', 'Main')],
        excludeChildrenIds: toIds('main'),
        dependantIds: toIds('d0', 'd1'),
        excludedDependantIds: toIds('d1'),
        appliedExcludedDependantIds: toIds('d1'),
        publishableIds: toIds('main', 'd0', 'd1'),
        schedulable: true,
    });
};

const setFields = (patch: Partial<typeof INITIAL_PUBLICATION_FIELDS_STATE>): void => {
    $publicationFields.set({ ...INITIAL_PUBLICATION_FIELDS_STATE, ...patch });
};

// What the second step holds for a request: an assignee, a title and a comment.
const REQUEST_FIELDS = {
    assignChecked: true,
    assigneeIds: ['user:system:a', 'user:system:b'],
    title: ' Spring campaign ',
    comment: ' Ready to go\n',
};

// The request the server answers with, with the assignees it kept.
const createIssueResult = (approverCount: number) => ({ getApprovers: () => Array(approverCount).fill('approver') });

// Ends the task the way the server would, with the callback the command handed to the tracker.
const completeTask = (state: 'SUCCESS' | 'ERROR', text = ''): void => {
    const [, config] = mockTrackTask.mock.calls[0];
    config.onComplete(state, text);
};

describe('publication dialog submit commands', () => {
    beforeEach(() => {
        Object.values(mocks).forEach((mock) => mock.mockReset());
        mockCanRequestPublish.mockReturnValue(true);
        mockPublishContent.mockReturnValue(okAsync('task-1'));
        mockCreateIssue.mockReturnValue(okAsync(createIssueResult(2)));
        setFields({});
        setReady();
    });

    afterEach(() => {
        closePublicationDialog();
        vi.restoreAllMocks();
        vi.useRealTimers();
    });

    describe('submitPublicationDialog', () => {
        describe('to publish', () => {
            it('should publish the items with the applied selection', async () => {
                await submitPublicationDialog();

                const [params] = mockPublishContent.mock.calls[0];
                expect(params.ids.map(String)).toEqual(['main']);
                expect(params.excludedIds.map(String)).toEqual(['d1']);
                expect(params.excludeChildrenIds.map(String)).toEqual(['main']);
            });

            it('should publish the ticked items only, without the unticked ones', async () => {
                $publicationDialog.set({
                    ...$publicationDialog.get(),
                    items: [createItem('main', 'Main'), createItem('other', 'Other')],
                    excludedItemIds: toIds('main'),
                    excludeChildrenIds: toIds('main', 'other'),
                });

                await submitPublicationDialog();

                const [params] = mockPublishContent.mock.calls[0];
                expect(params.ids.map(String)).toEqual(['other']);
                expect(params.excludedIds.map(String)).toEqual(['d1', 'main']);
                expect(params.excludeChildrenIds.map(String)).toEqual(['other']);
            });

            it('should publish without an unticked item that a ticked one requires, as it was resolved', async () => {
                $publicationDialog.set({
                    ...$publicationDialog.get(),
                    items: [createItem('main', 'Main'), createItem('other', 'Other')],
                    excludedItemIds: toIds('main'),
                    requiredDependantIds: toIds('main'),
                });

                await submitPublicationDialog();

                expect(mockPublishContent.mock.calls[0][0].excludedIds.map(String)).toEqual(['d1', 'main']);
            });

            it('should name the item published when a ticked one before it has nothing to publish', async () => {
                $publicationDialog.set({
                    ...$publicationDialog.get(),
                    items: [createItem('main', 'Main'), createItem('other', 'Other')],
                    publishableIds: toIds('other'),
                });

                await submitPublicationDialog();
                completeTask('SUCCESS');

                expect(mockNotifySuccess).toHaveBeenCalledExactlyOnceWith('dialog.publish.success.single Other');
            });

            it('should name the ticked item when it is the only one published', async () => {
                $publicationDialog.set({
                    ...$publicationDialog.get(),
                    items: [createItem('main', 'Main'), createItem('other', 'Other')],
                    excludedItemIds: toIds('main'),
                    publishableIds: toIds('other'),
                });

                await submitPublicationDialog();
                completeTask('SUCCESS');

                expect(mockNotifySuccess).toHaveBeenCalledExactlyOnceWith('dialog.publish.success.single Other');
            });

            it('should send no message and no schedule while nothing is entered', async () => {
                await submitPublicationDialog();

                const [params] = mockPublishContent.mock.calls[0];
                expect(params.message).toBeUndefined();
                expect(params.schedule).toBeUndefined();
            });

            it('should send the comment as the message, trimmed', async () => {
                setFields({ comment: ' Spring campaign\n' });

                await submitPublicationDialog();

                expect(mockPublishContent.mock.calls[0][0].message).toBe('Spring campaign');
            });

            it('should send a comment of several lines as a message of one line', async () => {
                setFields({ comment: 'Spring campaign\n\n  new   prices' });

                await submitPublicationDialog();

                expect(mockPublishContent.mock.calls[0][0].message).toBe('Spring campaign new prices');
            });

            it('should send no message for a blank comment', async () => {
                setFields({ comment: '   ' });

                await submitPublicationDialog();

                expect(mockPublishContent.mock.calls[0][0].message).toBeUndefined();
            });

            it('should not send dates that were entered and then unticked', async () => {
                setFields({ scheduleChecked: false, scheduleFrom: FROM, scheduleTo: TO });

                await submitPublicationDialog();

                expect(mockPublishContent.mock.calls[0][0].schedule).toBeUndefined();
            });

            it('should be submitting a publish until the server answers, then know the task', async () => {
                const submit = submitPublicationDialog();

                expect($publicationDialog.get().submitting).toBe('publish');
                expect($publicationDialog.get().taskId).toBeUndefined();

                await submit;

                expect($publicationDialog.get().submitting).toBe('publish');
                expect($publicationDialog.get().taskId).toBe('task-1');
            });

            it('should drop a load that waits, and track the task', async () => {
                await submitPublicationDialog();

                expect(mockCancelLoad).toHaveBeenCalledOnce();
                expect(mockTrackTask).toHaveBeenCalledExactlyOnceWith('task-1', expect.anything());
            });

            it('should tell how many items were published and close, once the task succeeds', async () => {
                await submitPublicationDialog();

                completeTask('SUCCESS');

                expect(mockNotifySuccess).toHaveBeenCalledExactlyOnceWith('dialog.publish.success.multiple 2');
                expect(mockCleanupTask).toHaveBeenCalledExactlyOnceWith('task-1');
                expect($publicationDialog.get()).toEqual(INITIAL_PUBLICATION_DIALOG_STATE);
            });

            it('should name the item when it is the only one published', async () => {
                $publicationDialog.setKey('publishableIds', toIds('main'));

                await submitPublicationDialog();
                completeTask('SUCCESS');

                expect(mockNotifySuccess).toHaveBeenCalledExactlyOnceWith('dialog.publish.success.single Main');
            });

            it('should tell what the task says and close, once the task fails', async () => {
                await submitPublicationDialog();

                completeTask('ERROR', 'Could not publish');

                expect(mockNotifyError).toHaveBeenCalledExactlyOnceWith('Could not publish');
                expect(mockNotifySuccess).not.toHaveBeenCalled();
                expect($publicationDialog.get().open).toBe(false);
            });

            it('should leave another dialog alone when the task of a closed one ends', async () => {
                await submitPublicationDialog();
                closePublicationDialog();
                setReady();

                completeTask('SUCCESS');

                expect($publicationDialog.get().open).toBe(true);
            });
        });

        describe('to schedule', () => {
            beforeEach(() => {
                setFields({ scheduleChecked: true, scheduleFrom: FROM, scheduleTo: TO, comment: 'Later' });
            });

            it('should send the dates and the comment', async () => {
                await submitPublicationDialog();

                const [params] = mockPublishContent.mock.calls[0];
                expect(params.schedule).toEqual({ from: FROM, to: TO });
                expect(params.message).toBe('Later');
            });

            it('should leave "online from" out when it is empty', async () => {
                setFields({ scheduleChecked: true, scheduleTo: TO, comment: 'Later' });

                await submitPublicationDialog();

                expect(mockPublishContent.mock.calls[0][0].schedule).toEqual({ from: undefined, to: TO });
            });

            it('should send nothing and go back to the second step when "online to" has passed meanwhile', async () => {
                vi.useFakeTimers();
                vi.setSystemTime(new Date(TO.getTime() - 60_000));
                setFields({ scheduleChecked: true, scheduleTo: TO, comment: 'Later' });
                $publicationDialog.setKey('step', 'summary');
                // Checked while the date was still ahead, as when it was typed.
                expect($isPublicationSubmitAllowed.get()).toBe(true);
                vi.setSystemTime(new Date(TO.getTime() + 60_000));

                await submitPublicationDialog();

                expect(mockPublishContent).not.toHaveBeenCalled();
                expect($publicationDialog.get()).toMatchObject({ step: 'publishing', submitting: undefined });
            });

            it('should send nothing and go back to the second step when "online from" has passed meanwhile', async () => {
                vi.useFakeTimers();
                vi.setSystemTime(new Date(FROM.getTime() - 60_000));
                setFields({ scheduleChecked: true, scheduleFrom: FROM, comment: 'Later' });
                $publicationDialog.setKey('step', 'summary');
                expect($isPublicationSubmitAllowed.get()).toBe(true);
                vi.setSystemTime(new Date(FROM.getTime() + 60_000));

                await submitPublicationDialog();

                expect(mockPublishContent).not.toHaveBeenCalled();
                expect($publicationDialog.get()).toMatchObject({ step: 'publishing', submitting: undefined });
            });

            it('should be submitting a schedule, with its task', async () => {
                const submit = submitPublicationDialog();

                expect($publicationDialog.get().submitting).toBe('schedule');

                await submit;

                expect($publicationDialog.get()).toMatchObject({ submitting: 'schedule', taskId: 'task-1' });
            });

            it('should tell how many items were scheduled, once the task succeeds', async () => {
                await submitPublicationDialog();

                completeTask('SUCCESS');

                expect(mockNotifySuccess).toHaveBeenCalledExactlyOnceWith('dialog.publication.scheduled.multiple 2');
            });

            it('should name the item when it is the only one scheduled', async () => {
                $publicationDialog.setKey('publishableIds', toIds('main'));

                await submitPublicationDialog();
                completeTask('SUCCESS');

                expect(mockNotifySuccess).toHaveBeenCalledExactlyOnceWith('dialog.publication.scheduled.single Main');
            });
        });

        describe('when the server refuses the publish', () => {
            beforeEach(() => {
                mockPublishContent.mockReturnValue(errAsync(new Error('Refused')));
            });

            it('should tell, and bring the dialog back as it was', async () => {
                setFields({ comment: 'Spring campaign' });

                await submitPublicationDialog();

                expect(mockNotifyError).toHaveBeenCalledExactlyOnceWith('dialog.publish.publishing.error');
                expect($publicationDialog.get()).toMatchObject({ open: true, step: 'publishing' });
                expect($publicationDialog.get().submitting).toBeUndefined();
                expect($publicationFields.get().comment).toBe('Spring campaign');
            });

            it('should load again, and track nothing', async () => {
                await submitPublicationDialog();

                expect(mockLoad).toHaveBeenCalledOnce();
                expect(mockTrackTask).not.toHaveBeenCalled();
            });
        });

        it('should tell, and bring the dialog back, when the publish call breaks', async () => {
            vi.spyOn(console, 'error').mockImplementation(() => undefined);
            mockPublishContent.mockReturnValue(Promise.reject(new Error('Broken')));

            await submitPublicationDialog();

            expect(mockNotifyError).toHaveBeenCalledExactlyOnceWith('dialog.publish.publishing.error');
            expect($publicationDialog.get().open).toBe(true);
            expect($publicationDialog.get().submitting).toBeUndefined();
            expect(mockLoad).toHaveBeenCalledOnce();
            expect(mockTrackTask).not.toHaveBeenCalled();
        });

        describe('when it cannot be submitted', () => {
            it.each([
                { name: 'the dependencies load', patch: { loading: true } },
                { name: 'an item is in progress', patch: { inProgressIds: toIds('main') } },
                { name: 'it is being submitted already', patch: { submitting: 'publish' as const } },
            ])('should do nothing while $name', async ({ patch }) => {
                $publicationDialog.set({ ...$publicationDialog.get(), ...patch });

                await submitPublicationDialog();

                expect(mockPublishContent).not.toHaveBeenCalled();
            });

            it('should do nothing while a field that is asked for is empty', async () => {
                setFields({ scheduleChecked: true });

                await submitPublicationDialog();

                expect(mockPublishContent).not.toHaveBeenCalled();
            });
        });

        describe('to request', () => {
            beforeEach(() => {
                setFields(REQUEST_FIELDS);
            });

            it('should create a publish request, and publish nothing', async () => {
                await submitPublicationDialog();

                expect(mockCreateIssue).toHaveBeenCalledOnce();
                expect(mockCreateIssue.mock.calls[0][0].type).toBe(IssueType.PUBLISH_REQUEST);
                expect(mockPublishContent).not.toHaveBeenCalled();
            });

            it('should send the title, the comment as the description, both trimmed, and the assignees', async () => {
                await submitPublicationDialog();

                const [params] = mockCreateIssue.mock.calls[0];
                expect(params.title).toBe('Spring campaign');
                expect(params.description).toBe('Ready to go');
                expect(params.approvers.map(String)).toEqual(['user:system:a', 'user:system:b']);
            });

            it('should keep the lines of the comment in the description', async () => {
                setFields({ ...REQUEST_FIELDS, comment: 'Ready to go\n\nAsk me first' });

                await submitPublicationDialog();

                expect(mockCreateIssue.mock.calls[0][0].description).toBe('Ready to go\n\nAsk me first');
            });

            it('should send the items with the applied selection', async () => {
                await submitPublicationDialog();

                expect(mockCreateIssue.mock.calls[0][0].publishRequest.toJson()).toEqual({
                    excludeIds: ['d1'],
                    items: [{ id: 'main', includeChildren: false }],
                });
            });

            it('should send the ticked items only, without the unticked ones', async () => {
                $publicationDialog.set({
                    ...$publicationDialog.get(),
                    items: [createItem('main', 'Main'), createItem('other', 'Other')],
                    excludedItemIds: toIds('main'),
                });

                await submitPublicationDialog();

                expect(mockCreateIssue.mock.calls[0][0].publishRequest.toJson()).toEqual({
                    excludeIds: ['d1', 'main'],
                    items: [{ id: 'other', includeChildren: true }],
                });
            });

            it('should include the children of an item that was not asked to leave them out', async () => {
                $publicationDialog.setKey('excludeChildrenIds', []);

                await submitPublicationDialog();

                expect(mockCreateIssue.mock.calls[0][0].publishRequest.toJson().items).toEqual([
                    { id: 'main', includeChildren: true },
                ]);
            });

            it('should send no schedule while it is not ticked, whatever dates were entered', async () => {
                setFields({ ...REQUEST_FIELDS, scheduleFrom: FROM, scheduleTo: TO });

                await submitPublicationDialog();

                expect(mockCreateIssue.mock.calls[0][0].schedule).toBeUndefined();
            });

            it('should send the dates of the schedule', async () => {
                setFields({ ...REQUEST_FIELDS, scheduleChecked: true, scheduleFrom: FROM, scheduleTo: TO });

                await submitPublicationDialog();

                expect(mockCreateIssue.mock.calls[0][0].schedule).toEqual({ from: FROM, to: TO });
            });

            it('should leave "online from" out when it is empty', async () => {
                setFields({ ...REQUEST_FIELDS, scheduleChecked: true, scheduleTo: TO });

                await submitPublicationDialog();

                expect(mockCreateIssue.mock.calls[0][0].schedule).toEqual({ from: undefined, to: TO });
            });

            it('should be submitting a request until the server answers, with no task', async () => {
                const submit = submitPublicationDialog();

                expect($publicationDialog.get().submitting).toBe('request');
                expect(mockCancelLoad).toHaveBeenCalledOnce();

                await submit;

                expect(mockTrackTask).not.toHaveBeenCalled();
            });

            it('should tell that the request was created and close', async () => {
                await submitPublicationDialog();

                expect(mockNotifySuccess).toHaveBeenCalledExactlyOnceWith('notify.publishRequest.created');
                expect(mockNotifyWarning).not.toHaveBeenCalled();
                expect($publicationDialog.get()).toEqual(INITIAL_PUBLICATION_DIALOG_STATE);
            });

            it('should warn when the server left an assignee out', async () => {
                mockCreateIssue.mockReturnValue(okAsync(createIssueResult(1)));

                await submitPublicationDialog();

                expect(mockNotifySuccess).toHaveBeenCalledOnce();
                expect(mockNotifyWarning).toHaveBeenCalledExactlyOnceWith('notify.issue.assignees.norights');
            });

            it('should tell what the server says, and bring the dialog back as it was, when it refuses', async () => {
                mockCreateIssue.mockReturnValue(errAsync(new Error('Refused')));

                await submitPublicationDialog();

                expect(mockNotifyError).toHaveBeenCalledExactlyOnceWith('Refused');
                expect(mockNotifySuccess).not.toHaveBeenCalled();
                expect($publicationDialog.get()).toMatchObject({ open: true, step: 'publishing' });
                expect($publicationDialog.get().submitting).toBeUndefined();
                expect($publicationFields.get()).toMatchObject(REQUEST_FIELDS);
                expect(mockLoad).toHaveBeenCalledOnce();
            });

            it('should bring the dialog back when the call breaks', async () => {
                vi.spyOn(console, 'error').mockImplementation(() => undefined);
                mockCreateIssue.mockReturnValue(Promise.reject(new Error('Broken')));

                await submitPublicationDialog();

                expect(mockNotifyError).toHaveBeenCalledExactlyOnceWith('Broken');
                expect($publicationDialog.get().open).toBe(true);
                expect($publicationDialog.get().submitting).toBeUndefined();
            });

            it('should do nothing while a field that is asked for is empty', async () => {
                setFields({ ...REQUEST_FIELDS, title: '  ' });

                await submitPublicationDialog();

                expect(mockCreateIssue).not.toHaveBeenCalled();
            });

            it('should do nothing while it is being submitted already', async () => {
                $publicationDialog.setKey('submitting', 'request');

                await submitPublicationDialog();

                expect(mockCreateIssue).not.toHaveBeenCalled();
            });
        });
    });

    describe('publishPublicationItemsNow', () => {
        beforeEach(() => {
            $publicationDialog.setKey('step', 'items');
        });

        it('should publish the items with the applied selection', async () => {
            await publishPublicationItemsNow();

            const [params] = mockPublishContent.mock.calls[0];
            expect(params.ids.map(String)).toEqual(['main']);
            expect(params.excludedIds.map(String)).toEqual(['d1']);
            expect(params.excludeChildrenIds.map(String)).toEqual(['main']);
        });

        it('should send no message and no schedule, whatever the second step holds', async () => {
            setFields({ scheduleChecked: true, scheduleFrom: FROM, scheduleTo: TO, comment: 'Later' });

            await publishPublicationItemsNow();

            const [params] = mockPublishContent.mock.calls[0];
            expect(params.message).toBeUndefined();
            expect(params.schedule).toBeUndefined();
        });

        it('should publish even while the second step is not filled', async () => {
            setFields({ assignChecked: true });

            await publishPublicationItemsNow();

            expect(mockPublishContent).toHaveBeenCalledOnce();
        });

        it('should show the progress, tell that the items were published and close', async () => {
            setFields({ scheduleChecked: true, scheduleFrom: FROM, comment: 'Later' });

            await publishPublicationItemsNow();
            expect($publicationDialog.get()).toMatchObject({ submitting: 'publish', taskId: 'task-1' });

            completeTask('SUCCESS');

            expect(mockNotifySuccess).toHaveBeenCalledExactlyOnceWith('dialog.publish.success.multiple 2');
            expect($publicationDialog.get().open).toBe(false);
        });

        it('should tell, and bring the dialog back on its first step, when the server refuses', async () => {
            mockPublishContent.mockReturnValue(errAsync(new Error('Refused')));

            await publishPublicationItemsNow();

            expect(mockNotifyError).toHaveBeenCalledExactlyOnceWith('dialog.publish.publishing.error');
            expect($publicationDialog.get()).toMatchObject({ open: true, step: 'items' });
            expect($publicationDialog.get().submitting).toBeUndefined();
            expect(mockLoad).toHaveBeenCalledOnce();
        });

        it.each([
            { name: 'the dependencies load', patch: { loading: true } },
            { name: 'an item is in progress', patch: { inProgressIds: toIds('main') } },
            { name: 'a dependency cannot be published by the user', patch: { notPublishableIds: toIds('d0') } },
            { name: 'it is being submitted already', patch: { submitting: 'publish' as const } },
        ])('should do nothing while $name', async ({ patch }) => {
            $publicationDialog.set({ ...$publicationDialog.get(), ...patch });

            await publishPublicationItemsNow();

            expect(mockPublishContent).not.toHaveBeenCalled();
        });
    });
});
