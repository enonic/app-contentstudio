import { afterEach, beforeEach, describe, expect, it, type Mock, vi } from 'vitest';
import { AppError } from '@enonic/ui-utils';
import { IssueStatus } from '../../../../app/issue/IssueStatus';
import { IssueType } from '../../../shared/lib/cms/issue/IssueType';
import { type PublishRequest } from '../../../../app/issue/PublishRequest';
import { setActiveProjectResolver } from '../../../shared/lib/url/cms';
import { errorResponse, jsonResponse, restoreFetch, stubFetch } from '../../../shared/lib/test/fetch.test.utils';
import {
    createIssue,
    createIssueComment,
    deleteIssueComment,
    fetchIssue,
    findIssueAssignees,
    findIssuesByContent,
    listIssueComments,
    listIssues,
    updateIssue,
    updateIssueComment,
} from './issues.api';

vi.mock('../../../../app/issue/Issue', () => {
    class Issue {
        constructor(readonly issueFrom: { modifiedTime?: string }) {}

        getModifiedTime(): Date {
            return new Date(this.issueFrom.modifiedTime ?? 0);
        }

        static fromJson(json: { modifiedTime?: string }): Issue {
            return new Issue(json);
        }
    }

    return { Issue };
});

vi.mock('../../../../app/issue/IssueWithAssignees', () => ({
    IssueWithAssignees: { fromJson: (json: unknown) => ({ issueWithAssigneesFrom: json }) },
}));

vi.mock('../../../../app/issue/IssueComment', () => ({
    IssueComment: {
        fromJson: (json: { id: string; createdTime: string }) => ({
            commentFrom: json,
            getCreatedTime: () => new Date(json.createdTime),
        }),
    },
}));

// The IssueComment module is mocked above; assertions read the mock-injected field.
type MockedComment = { commentFrom: { id: string } };

const publishRequestStub = {
    toJson: () => ({ excludeIds: ['x-1'], items: [{ id: 'i-1', includeChildren: true }] }),
} as unknown as PublishRequest;

let mockFetch: Mock;

beforeEach(() => {
    mockFetch = stubFetch();
    setActiveProjectResolver(() => 'test-project');
});

afterEach(() => {
    restoreFetch();
    setActiveProjectResolver(() => undefined);
});

describe('findIssueAssignees', () => {
    it('should GET the assignees of the project with the query and size, and parse the users', async () => {
        mockFetch.mockResolvedValue(
            jsonResponse({ principals: [{ key: 'user:system:editor', displayName: 'Editor' }], totalSize: 1 }),
        );

        const result = await findIssueAssignees({ query: 'ed it', size: 20 });

        const [url, init] = mockFetch.mock.calls[0];
        expect(url).toContain('/rest-v2/cs/cms/test-project/issue/assignees?query=ed+it&size=20');
        expect(init.method).toBe('GET');
        expect(result._unsafeUnwrap().map((principal) => principal.key)).toEqual(['user:system:editor']);
    });

    it('should leave an empty query out', async () => {
        mockFetch.mockResolvedValue(jsonResponse({ principals: [], totalSize: 0 }));

        await findIssueAssignees({ query: '', size: 20 });

        const [url] = mockFetch.mock.calls[0];
        expect(url).toContain('/issue/assignees?size=20');
    });

    it('should return an AppError for non-ok responses', async () => {
        mockFetch.mockResolvedValue(errorResponse(500, 'Server Error'));

        const result = await findIssueAssignees({ size: 20 });

        expect(result.isErr()).toBe(true);
        expect(result._unsafeUnwrapErr()).toBeInstanceOf(AppError);
    });
});

describe('listIssues', () => {
    it('should POST the list payload with a null type and parse the issues and total', async () => {
        mockFetch.mockResolvedValue(jsonResponse({ issues: [{ id: 'iss-1' }], metadata: { totalHits: 7 } }));

        const result = await listIssues({ from: 0, size: 50 });

        const [url, init] = mockFetch.mock.calls[0];
        expect(url).toContain('/rest-v2/cs/cms/test-project/issue/list');
        expect(init.method).toBe('POST');

        const body = JSON.parse(init.body);
        expect(Object.keys(body)).toEqual(['type', 'from', 'size', 'assignedToMe', 'createdByMe', 'resolveAssignees']);
        expect(body).toEqual({
            type: null,
            from: 0,
            size: 50,
            assignedToMe: false,
            createdByMe: false,
            resolveAssignees: true,
        });
        expect(result.isOk()).toBe(true);
        expect(result._unsafeUnwrap()).toEqual({
            issues: [{ issueWithAssigneesFrom: { id: 'iss-1' } }],
            totalHits: 7,
        });
    });

    it('should return an AppError for non-ok responses', async () => {
        mockFetch.mockResolvedValue(errorResponse(500, 'Server Error'));

        const result = await listIssues({ from: 0, size: 50 });

        expect(result.isErr()).toBe(true);
        expect(result._unsafeUnwrapErr()).toBeInstanceOf(AppError);
    });
});

describe('findIssuesByContent', () => {
    it('should POST the content id with the status name and a fixed page', async () => {
        mockFetch.mockResolvedValue(jsonResponse({ issues: [] }));

        const result = await findIssuesByContent('content-1', IssueStatus.OPEN);

        const [url, init] = mockFetch.mock.calls[0];
        expect(url).toContain('/rest-v2/cs/cms/test-project/issue/findIssues');
        expect(init.method).toBe('POST');
        expect(JSON.parse(init.body)).toEqual({ status: 'OPEN', from: 0, size: 10, contentIds: ['content-1'] });
        expect(result._unsafeUnwrap()).toEqual([]);
    });

    it('should return the issues most recently modified first', async () => {
        mockFetch.mockResolvedValue(
            jsonResponse({
                issues: [
                    { id: 'middle', modifiedTime: '2026-02-01T00:00:00Z' },
                    { id: 'oldest', modifiedTime: '2026-01-01T00:00:00Z' },
                    { id: 'newest', modifiedTime: '2026-03-01T00:00:00Z' },
                ],
            }),
        );

        const result = await findIssuesByContent('content-1', IssueStatus.OPEN);

        expect(
            result._unsafeUnwrap().map((issue) => (issue as unknown as { issueFrom: { id: string } }).issueFrom.id),
        ).toEqual(['newest', 'middle', 'oldest']);
    });

    it('should return an error when the request fails', async () => {
        mockFetch.mockResolvedValue(errorResponse(500));

        const result = await findIssuesByContent('content-1', IssueStatus.OPEN);

        expect(result.isErr()).toBe(true);
    });
});

describe('createIssue', () => {
    it('should POST the create payload with a null schedule and parse the issue', async () => {
        mockFetch.mockResolvedValue(jsonResponse({ id: 'iss-new' }));

        const result = await createIssue({
            title: 'My issue',
            description: 'Details',
            approvers: ['user:system:su'],
            publishRequest: publishRequestStub,
        });

        const [url, init] = mockFetch.mock.calls[0];
        expect(url).toContain('/rest-v2/cs/cms/test-project/issue/create');

        const body = JSON.parse(init.body);
        expect(Object.keys(body)).toEqual(['title', 'description', 'approvers', 'publishRequest', 'schedule']);
        expect(body).toEqual({
            title: 'My issue',
            description: 'Details',
            approvers: ['user:system:su'],
            publishRequest: { excludeIds: ['x-1'], items: [{ id: 'i-1', includeChildren: true }] },
            schedule: null,
        });
        expect(result.isOk()).toBe(true);
        expect(result._unsafeUnwrap()).toEqual({ issueFrom: { id: 'iss-new' } });
    });

    it('should omit approvers from the payload when none are given', async () => {
        mockFetch.mockResolvedValue(jsonResponse({ id: 'iss-new' }));

        await createIssue({ title: 't', description: '', publishRequest: publishRequestStub });

        const [, init] = mockFetch.mock.calls[0];
        expect(Object.keys(JSON.parse(init.body))).toEqual(['title', 'description', 'publishRequest', 'schedule']);
    });

    it('should serialize the type name before the schedule for the publish-request variant', async () => {
        mockFetch.mockResolvedValue(jsonResponse({ id: 'iss-new' }));

        await createIssue({
            title: 't',
            description: '',
            publishRequest: publishRequestStub,
            type: IssueType.PUBLISH_REQUEST,
        });

        const body = JSON.parse(mockFetch.mock.calls[0][1].body);
        expect(Object.keys(body)).toEqual(['title', 'description', 'publishRequest', 'type', 'schedule']);
        expect(body.type).toBe('PUBLISH_REQUEST');
    });

    it('should send the dates of the schedule', async () => {
        mockFetch.mockResolvedValue(jsonResponse({ id: 'iss-new' }));

        await createIssue({
            title: 't',
            description: '',
            publishRequest: publishRequestStub,
            schedule: { from: new Date('2030-01-01T08:00:00Z'), to: new Date('2030-02-01T08:00:00Z') },
        });

        expect(JSON.parse(mockFetch.mock.calls[0][1].body).schedule).toEqual({
            from: '2030-01-01T08:00:00.000Z',
            to: '2030-02-01T08:00:00.000Z',
        });
    });

    it('should leave a date of the schedule empty when it is not given', async () => {
        mockFetch.mockResolvedValue(jsonResponse({ id: 'iss-new' }));

        await createIssue({
            title: 't',
            description: '',
            publishRequest: publishRequestStub,
            schedule: { to: new Date('2030-02-01T08:00:00Z') },
        });

        expect(JSON.parse(mockFetch.mock.calls[0][1].body).schedule).toEqual({
            from: null,
            to: '2030-02-01T08:00:00.000Z',
        });
    });

    it('should send no schedule when it has no date', async () => {
        mockFetch.mockResolvedValue(jsonResponse({ id: 'iss-new' }));

        await createIssue({ title: 't', description: '', publishRequest: publishRequestStub, schedule: {} });

        expect(JSON.parse(mockFetch.mock.calls[0][1].body).schedule).toBeNull();
    });
});

describe('fetchIssue', () => {
    it('should GET the issue by id with the id as a query param', async () => {
        mockFetch.mockResolvedValue(jsonResponse({ id: 'iss-1' }));

        const result = await fetchIssue('iss-1');

        const [url, init] = mockFetch.mock.calls[0];
        expect(url).toContain('/rest-v2/cs/cms/test-project/issue/id?id=iss-1');
        expect(init.method).toBe('GET');
        expect(result.isOk()).toBe(true);
        expect(result._unsafeUnwrap()).toEqual({ issueFrom: { id: 'iss-1' } });
    });

    it('should return an AppError for non-ok responses', async () => {
        mockFetch.mockResolvedValue(errorResponse(404, 'Not Found'));

        const result = await fetchIssue('iss-404');

        expect(result.isErr()).toBe(true);
        expect(result._unsafeUnwrapErr()).toBeInstanceOf(AppError);
    });
});

describe('updateIssue', () => {
    it('should POST the full update payload with an always-present publish schedule', async () => {
        mockFetch.mockResolvedValue(jsonResponse({ id: 'iss-1' }));

        const result = await updateIssue({
            id: 'iss-1',
            title: 'Renamed',
            description: 'd',
            status: IssueStatus.CLOSED,
            approvers: ['user:system:su'],
            publishRequest: publishRequestStub,
            publishFrom: new Date('2030-01-01T00:00:00.000Z'),
        });

        const [url, init] = mockFetch.mock.calls[0];
        expect(url).toContain('/rest-v2/cs/cms/test-project/issue/update');

        const body = JSON.parse(init.body);
        expect(Object.keys(body)).toEqual([
            'id',
            'title',
            'description',
            'status',
            'publishSchedule',
            'isPublish',
            'autoSave',
            'approvers',
            'publishRequest',
        ]);
        expect(body.status).toBe('CLOSED');
        expect(body.publishSchedule).toEqual({ from: '2030-01-01T00:00:00.000Z', to: null });
        expect(body.isPublish).toBe(false);
        expect(body.autoSave).toBe(false);
        expect(body.approvers).toEqual(['user:system:su']);
        expect(result.isOk()).toBe(true);
        expect(result._unsafeUnwrap()).toEqual({ issueFrom: { id: 'iss-1' } });
    });

    it('should emit a null-null publish schedule and omit unset lists for the minimal update', async () => {
        mockFetch.mockResolvedValue(jsonResponse({ id: 'iss-1' }));

        await updateIssue({ id: 'iss-1', title: 't', description: '', status: IssueStatus.OPEN });

        const body = JSON.parse(mockFetch.mock.calls[0][1].body);
        expect(Object.keys(body)).toEqual([
            'id',
            'title',
            'description',
            'status',
            'publishSchedule',
            'isPublish',
            'autoSave',
        ]);
        expect(body.status).toBe('OPEN');
        expect(body.publishSchedule).toEqual({ from: null, to: null });
    });
});

describe('listIssueComments', () => {
    it('should POST the comment list payload and parse comments sorted by created time', async () => {
        mockFetch.mockResolvedValue(
            jsonResponse({
                issueComments: [
                    { id: 'c-2', createdTime: '2030-01-02T00:00:00.000Z' },
                    { id: 'c-1', createdTime: '2030-01-01T00:00:00.000Z' },
                ],
                metadata: { totalHits: 2 },
            }),
        );

        const result = await listIssueComments('iss-1');

        const [url, init] = mockFetch.mock.calls[0];
        expect(url).toContain('/rest-v2/cs/cms/test-project/issue/comment/list');

        const body = JSON.parse(init.body);
        expect(body).toEqual({ issue: 'iss-1', from: 0, size: 150 });
        expect(result.isOk()).toBe(true);
        const commentIds = result
            ._unsafeUnwrap()
            .map((comment) => (comment as unknown as MockedComment).commentFrom.id);
        expect(commentIds).toEqual(['c-1', 'c-2']);
    });
});

describe('createIssueComment', () => {
    it('should POST the comment payload with the creator key', async () => {
        mockFetch.mockResolvedValue(jsonResponse({ id: 'c-1', createdTime: '2030-01-01T00:00:00.000Z' }));

        const result = await createIssueComment({
            issueId: 'iss-1',
            text: 'hello',
            creator: 'user:system:su',
        });

        const [url, init] = mockFetch.mock.calls[0];
        expect(url).toContain('/rest-v2/cs/cms/test-project/issue/comment');
        expect(url).not.toContain('comment/list');

        expect(JSON.parse(init.body)).toEqual({ issue: 'iss-1', text: 'hello', creator: 'user:system:su' });
        expect(result.isOk()).toBe(true);
        expect((result._unsafeUnwrap() as unknown as MockedComment).commentFrom.id).toBe('c-1');
    });
});

describe('updateIssueComment', () => {
    it('should POST the comment id and text to the update endpoint', async () => {
        mockFetch.mockResolvedValue(jsonResponse({ id: 'c-1', createdTime: '2030-01-01T00:00:00.000Z' }));

        const result = await updateIssueComment({ commentId: 'c-1', text: 'edited' });

        const [url, init] = mockFetch.mock.calls[0];
        expect(url).toContain('/rest-v2/cs/cms/test-project/issue/comment/update');
        expect(JSON.parse(init.body)).toEqual({ comment: 'c-1', text: 'edited' });
        expect(result.isOk()).toBe(true);
    });
});

describe('deleteIssueComment', () => {
    it('should POST the comment id and derive the result from the returned ids', async () => {
        mockFetch.mockResolvedValue(jsonResponse({ ids: ['c-1'] }));

        const result = await deleteIssueComment('c-1');

        const [url, init] = mockFetch.mock.calls[0];
        expect(url).toContain('/rest-v2/cs/cms/test-project/issue/comment/delete');
        expect(JSON.parse(init.body)).toEqual({ comment: 'c-1' });
        expect(result._unsafeUnwrap()).toBe(true);
    });

    it('should resolve false when the server deletes nothing', async () => {
        mockFetch.mockResolvedValue(jsonResponse({ ids: [] }));

        const result = await deleteIssueComment('c-404');

        expect(result._unsafeUnwrap()).toBe(false);
    });
});
