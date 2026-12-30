import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ContentSummaryAndCompareStatus } from '../../../../app/content/ContentSummaryAndCompareStatus';
import type { Project } from '../../../../app/settings/data/project/Project';

type Named = { key: string; displayName: string };

type Subscription = {
    contentId: string;
    project: string;
    active: boolean;
    emit: (keys: string[]) => void;
};

const mocks = vi.hoisted(() => ({
    collaborationEnabled: true,
    user: { key: 'user:system:me', displayName: 'Me' } as { key: string; displayName: string } | undefined,
    subscriptions: [] as Subscription[],
    lookups: [] as string[][],
    projects: [] as { getName(): string }[],
    projectUpdatedListeners: [] as ((event: { getProjectName(): string }) => void)[],
    lookup: (keys: string[]): Promise<Named[]> =>
        Promise.resolve(keys.map((key) => ({ key, displayName: `Name of ${key}` }))),
}));

const runLookup = vi.hoisted(() => (keys: string[]): Promise<Named[]> => {
    mocks.lookups.push(keys);
    return mocks.lookup(keys);
});

vi.mock('../../../../app/stores/collaboration', () => ({
    subscribe: (contentId: string, project: string, callback: (collaborators: Set<string>) => void) => {
        const subscription: Subscription = {
            contentId,
            project,
            active: true,
            emit: (keys) => callback(new Set(keys)),
        };
        mocks.subscriptions.push(subscription);
        callback(new Set());

        return () => {
            subscription.active = false;
        };
    },
}));

vi.mock('../../../entities/principal/api/principals.api', async () => {
    const { ResultAsync } = await import('neverthrow');

    return {
        resolvePrincipalsByKeys: (keys: string[]) =>
            ResultAsync.fromPromise(runLookup(keys.map((key) => key.toString())), (error) => error),
    };
});

vi.mock('@enonic/lib-admin-ui/auth/AuthContext', () => ({
    AuthContext: {
        get: () => ({
            getUser: () =>
                mocks.user && {
                    getKey: () => ({ toString: () => mocks.user?.key }),
                    getDisplayName: () => mocks.user?.displayName,
                },
        }),
    },
}));

vi.mock('../../../shared/lib/cms/security/auth', () => ({
    getCurrentUser: () => mocks.user,
}));

vi.mock('@enonic/lib-admin-ui/util/Config', async (importOriginal) => {
    const original = await importOriginal<typeof import('@enonic/lib-admin-ui/util/Config')>();
    vi.spyOn(original.CONFIG, 'isTrue').mockImplementation(() => mocks.collaborationEnabled);
    vi.spyOn(original.CONFIG, 'getLocale').mockImplementation(() => 'en');

    return original;
});

vi.mock('@enonic/lib-admin-ui/DefaultErrorHandler', () => ({
    DefaultErrorHandler: { handle: vi.fn() },
}));

vi.mock('../../../shared/notifications', () => ({
    handleError: vi.fn(),
    notifyError: vi.fn(),
    notifyWarning: vi.fn(),
}));

vi.mock('./wizardPublishRequest.service', () => ({
    watchWizardPublishRequest: vi.fn(),
    unwatchWizardPublishRequest: vi.fn(),
}));

vi.mock('../../../../app/settings/resource/ProjectGetRequest', async () => {
    const { default: Q } = await import('q');

    class ProjectGetRequest {
        constructor(private readonly name: string) {}

        sendAndParse() {
            return Q(mocks.projects.find((project) => project.getName() === this.name));
        }
    }

    return { ProjectGetRequest };
});

vi.mock('../../../../app/settings/event/ProjectUpdatedEvent', () => ({
    ProjectUpdatedEvent: {
        on: (listener: (event: { getProjectName(): string }) => void) => {
            mocks.projectUpdatedListeners.push(listener);
        },
    },
}));
vi.mock('../../../features/rename/model/renameContentDialog.store', () => ({ openRenameContentDialog: vi.fn() }));
vi.mock('../../../widgets/context-panel/openContextWidget', () => ({ openContextWidget: vi.fn() }));

import { setActiveProject } from '../../../entities/project/activeProject.store';
import { $wizardDraftName, setDraftName } from './wizardContent.store';
import { $wizardToolbar } from './wizardToolbar.store';
import { $activeProjectInfo } from '../../../entities/project/activeProjectInfo.store';
import { ContentName } from '../../../../app/content/ContentName';
import { PublishStatus } from '../../../../app/publish/PublishStatus';
import { openRenameContentDialog } from '../../../features/rename/model/renameContentDialog.store';
import {
    onWizardContentRenamed,
    renameWizardContent,
    setWizardToolbarItem,
    startWizardToolbar,
    stopWizardToolbar,
} from './wizardToolbar.service';

const flush = async (): Promise<void> => {
    for (let i = 0; i < 5; i++) {
        await new Promise((resolve) => setTimeout(resolve, 0));
    }
};

type ProjectOptions = {
    name?: string;
    displayName?: string;
    language?: string;
    icon?: boolean;
    parents?: boolean;
};

const createProject = ({
    name = 'my-project',
    displayName = 'My project',
    language = '',
    icon = false,
    parents = false,
}: ProjectOptions = {}): Project =>
    ({
        getName: () => name,
        getDisplayName: () => displayName,
        getLanguage: () => language,
        getIcon: () => (icon ? {} : undefined),
        hasParents: () => parents,
    }) as unknown as Project;

type ItemOptions = {
    publishStatus?: PublishStatus | null;
    summary?: { name?: string; from?: Date; to?: Date; published?: Date } | null;
    path?: { parent: string; name: string } | null;
    inherited?: boolean;
    dataInherited?: boolean;
};

const createItem = ({
    publishStatus = null,
    summary = null,
    path = { parent: '/site', name: 'page' },
    inherited = false,
    dataInherited = false,
}: ItemOptions = {}): ContentSummaryAndCompareStatus =>
    ({
        getContentId: () => ({ toString: () => 'content-1' }),
        getPublishStatus: () => publishStatus,
        getContentSummary: () =>
            summary && {
                getName: () => (summary.name == null ? null : { toString: () => summary.name }),
                getPublishFromTime: () => summary.from,
                getPublishToTime: () => summary.to,
                getPublishTime: () => summary.published,
            },
        getPath: () =>
            path && {
                getName: () => path.name,
                getParentPath: () => ({ toString: () => path.parent }),
            },
        isInherited: () => inherited,
        isDataInherited: () => dataInherited,
    }) as unknown as ContentSummaryAndCompareStatus;

const useProjects = (active: Project, others: Project[] = []): void => {
    mocks.projects = [active, ...others];
    setActiveProject(active);
};

const updateProject = (project: Project): void => {
    mocks.projects = mocks.projects.map((candidate) =>
        candidate.getName() === project.getName() ? project : candidate,
    );
    setActiveProject(project);
    mocks.projectUpdatedListeners.forEach((listener) => listener({ getProjectName: () => project.getName() }));
};

const describeProject = () => {
    const { label, name, language, hasIcon, isLayer } = $activeProjectInfo.get();
    return {
        projectLabel: label,
        projectName: name,
        projectLanguage: language,
        projectHasIcon: hasIcon,
        isLayerProject: isLayer,
    };
};

const describeContent = () => {
    const {
        publishStatus,
        contentName,
        contentParentPath,
        canRenameContentPath,
        isContentOnline,
        isContentInherited,
        isContentDataInherited,
    } = $wizardToolbar.get();

    return {
        publishStatus,
        contentName,
        contentParentPath,
        canRenameContentPath,
        isContentOnline,
        isContentInherited,
        isContentDataInherited,
    };
};

const DAY_MS = 24 * 60 * 60 * 1000;

describe('ContentWizardToolbar header (characterization of the legacy rules)', () => {
    beforeEach(() => {
        mocks.collaborationEnabled = false;
        mocks.projects = [];
        mocks.projectUpdatedListeners = [];
        $wizardDraftName.set(null);
        useProjects(createProject());
    });

    afterEach(() => {
        stopWizardToolbar();
    });

    describe('project', () => {
        it('shows the display name of the active project', async () => {
            startWizardToolbar();
            await flush();

            expect(describeProject()).toMatchInlineSnapshot(`
              {
                "isLayerProject": false,
                "projectHasIcon": false,
                "projectLabel": "My project",
                "projectLanguage": "",
                "projectName": "my-project",
              }
            `);
        });

        it('adds the language, the icon and the layer mark', async () => {
            useProjects(createProject({ language: 'no', icon: true, parents: true }), [
                createProject({ name: 'other' }),
            ]);
            startWizardToolbar();
            await flush();

            expect(describeProject()).toMatchInlineSnapshot(`
              {
                "isLayerProject": true,
                "projectHasIcon": true,
                "projectLabel": "My project (no)",
                "projectLanguage": "no",
                "projectName": "my-project",
              }
            `);
        });

        it('falls back to the name of a project without a display name', async () => {
            useProjects(createProject({ displayName: '' }));
            startWizardToolbar();
            await flush();

            expect(describeProject()).toMatchInlineSnapshot(`
              {
                "isLayerProject": false,
                "projectHasIcon": false,
                "projectLabel": "my-project",
                "projectLanguage": "",
                "projectName": "my-project",
              }
            `);
        });

        it('follows an update of the active project', async () => {
            startWizardToolbar();
            await flush();

            updateProject(createProject({ displayName: 'Renamed', language: 'en', icon: true, parents: true }));
            await flush();

            expect(describeProject()).toMatchInlineSnapshot(`
              {
                "isLayerProject": true,
                "projectHasIcon": true,
                "projectLabel": "Renamed (en)",
                "projectLanguage": "en",
                "projectName": "my-project",
              }
            `);
        });

        it('is empty without an active project', () => {
            setActiveProject(undefined);

            expect(describeProject()).toMatchInlineSnapshot(`
              {
                "isLayerProject": false,
                "projectHasIcon": false,
                "projectLabel": "",
                "projectLanguage": "",
                "projectName": "",
              }
            `);
        });
    });

    describe('content', () => {
        it('starts empty', () => {
            startWizardToolbar();

            expect(describeContent()).toMatchInlineSnapshot(`
              {
                "canRenameContentPath": false,
                "contentName": "",
                "contentParentPath": "",
                "isContentDataInherited": false,
                "isContentInherited": false,
                "isContentOnline": false,
                "publishStatus": null,
              }
            `);
        });

        it('takes the publish status of the item', () => {
            startWizardToolbar();
            const statuses = [
                PublishStatus.ONLINE,
                PublishStatus.PENDING,
                PublishStatus.EXPIRED,
                PublishStatus.OFFLINE,
            ];

            const result = statuses.map((publishStatus) => {
                setWizardToolbarItem(createItem({ publishStatus }));
                const { publishStatus: status, isContentOnline } = describeContent();
                return `${status}:${isContentOnline ? 'online' : 'offline'}`;
            });

            expect(result).toMatchInlineSnapshot(`
              [
                "online:online",
                "pending:online",
                "expired:online",
                "offline:offline",
              ]
            `);
        });

        it('works the publish status out of the summary when the item has none', () => {
            startWizardToolbar();
            const now = Date.now();
            const summaries = {
                neverPublished: {},
                published: { from: new Date(now - DAY_MS) },
                scheduled: { from: new Date(now + DAY_MS) },
                expired: { from: new Date(now - 2 * DAY_MS), to: new Date(now - DAY_MS) },
            };

            const result = Object.entries(summaries).map(([label, summary]) => {
                setWizardToolbarItem(createItem({ summary }));
                const { publishStatus, isContentOnline } = describeContent();
                return `${label} → ${publishStatus}:${isContentOnline ? 'online' : 'offline'}`;
            });

            expect(result).toMatchInlineSnapshot(`
              [
                "neverPublished → offline:offline",
                "published → online:online",
                "scheduled → pending:online",
                "expired → expired:online",
              ]
            `);
        });

        it('keeps the previous publish status when the item has neither', () => {
            startWizardToolbar();
            setWizardToolbarItem(createItem({ publishStatus: PublishStatus.ONLINE }));
            setWizardToolbarItem(createItem());

            expect(describeContent()).toMatchInlineSnapshot(`
              {
                "canRenameContentPath": true,
                "contentName": "page",
                "contentParentPath": "/site",
                "isContentDataInherited": false,
                "isContentInherited": false,
                "isContentOnline": true,
                "publishStatus": "online",
              }
            `);
        });

        it('takes the name from the draft, then the summary, then the path', () => {
            startWizardToolbar();
            const names: Record<string, string> = {};

            setWizardToolbarItem(createItem());
            names.fromPath = describeContent().contentName;

            setWizardToolbarItem(createItem({ summary: { name: 'summary-name' } }));
            names.fromSummary = describeContent().contentName;

            setDraftName(new ContentName('draft-name'));
            setWizardToolbarItem(createItem({ summary: { name: 'summary-name' } }));
            names.fromDraft = describeContent().contentName;

            expect(names).toMatchInlineSnapshot(`
              {
                "fromDraft": "draft-name",
                "fromPath": "page",
                "fromSummary": "summary-name",
              }
            `);
        });

        it('shows no name for an unnamed content', () => {
            startWizardToolbar();
            const names: Record<string, string> = {};

            setWizardToolbarItem(createItem({ path: { parent: '/site', name: '__unnamed__123' } }));
            names.unnamedPath = describeContent().contentName;

            setWizardToolbarItem(createItem({ summary: { name: '__unnamed__123' } }));
            names.unnamedSummary = describeContent().contentName;

            expect(names).toMatchInlineSnapshot(`
              {
                "unnamedPath": "",
                "unnamedSummary": "",
              }
            `);
        });

        it('takes the parent path and the inheritance of the item', () => {
            startWizardToolbar();
            setWizardToolbarItem(createItem({ inherited: true, dataInherited: true }));

            expect(describeContent()).toMatchInlineSnapshot(`
              {
                "canRenameContentPath": true,
                "contentName": "page",
                "contentParentPath": "/site",
                "isContentDataInherited": true,
                "isContentInherited": true,
                "isContentOnline": false,
                "publishStatus": null,
              }
            `);
        });

        it('does not let a content without a path be renamed', () => {
            startWizardToolbar();
            setWizardToolbarItem(createItem({ path: null }));

            expect(describeContent()).toMatchInlineSnapshot(`
              {
                "canRenameContentPath": false,
                "contentName": "",
                "contentParentPath": "",
                "isContentDataInherited": false,
                "isContentInherited": false,
                "isContentOnline": false,
                "publishStatus": null,
              }
            `);
        });

        it('clears the content when the toolbar is removed', () => {
            startWizardToolbar();
            setWizardToolbarItem(createItem({ publishStatus: PublishStatus.ONLINE, inherited: true }));
            stopWizardToolbar();

            expect(describeContent()).toMatchInlineSnapshot(`
              {
                "canRenameContentPath": false,
                "contentName": "",
                "contentParentPath": "",
                "isContentDataInherited": false,
                "isContentInherited": false,
                "isContentOnline": false,
                "publishStatus": null,
              }
            `);
        });
    });

    describe('rename', () => {
        const answerDialog = (name: string | undefined): void => {
            vi.mocked(openRenameContentDialog).mockReset().mockResolvedValue(name);
        };

        it('asks for a name with the path of the item and the draft name', async () => {
            answerDialog(undefined);
            startWizardToolbar();
            setWizardToolbarItem(createItem());
            setDraftName(new ContentName('draft'));

            renameWizardContent();
            await flush();

            expect(vi.mocked(openRenameContentDialog).mock.calls[0][0]).toMatchObject({
                initialName: 'draft',
                persistedName: 'page',
                isPublished: false,
            });
        });

        it('tells the dialog that the content is published after the item is replaced with an online one', async () => {
            const from = new Date(Date.now() - DAY_MS);
            answerDialog(undefined);
            startWizardToolbar();
            setWizardToolbarItem(createItem({ summary: { name: 'page', from } }));
            setWizardToolbarItem(createItem({ summary: { name: 'page', from, published: from } }));

            renameWizardContent();
            await flush();

            expect(vi.mocked(openRenameContentDialog).mock.calls[0][0]).toMatchObject({ isPublished: true });
        });

        it('does not tell the dialog that a modified content is published', async () => {
            const from = new Date(Date.now() - DAY_MS);
            answerDialog(undefined);
            startWizardToolbar();
            setWizardToolbarItem(createItem({ summary: { name: 'page', from } }));

            renameWizardContent();
            await flush();

            expect(vi.mocked(openRenameContentDialog).mock.calls[0][0]).toMatchObject({ isPublished: false });
        });

        it('sets the draft name and calls the listener when the name is confirmed', async () => {
            const listener = vi.fn();
            answerDialog('renamed');
            startWizardToolbar();
            onWizardContentRenamed(listener);
            setWizardToolbarItem(createItem());

            renameWizardContent();
            await flush();

            expect($wizardDraftName.get()?.toString()).toBe('renamed');
            expect(listener).toHaveBeenCalledWith('renamed');
        });

        it('does not call the listener when the dialog is dismissed', async () => {
            const listener = vi.fn();
            answerDialog(undefined);
            startWizardToolbar();
            onWizardContentRenamed(listener);
            setWizardToolbarItem(createItem());

            renameWizardContent();
            await flush();

            expect(listener).not.toHaveBeenCalled();
        });

        it('does not ask for a name when the item has no path', () => {
            answerDialog('renamed');
            startWizardToolbar();
            setWizardToolbarItem(createItem({ path: null }));

            renameWizardContent();

            expect(openRenameContentDialog).not.toHaveBeenCalled();
        });
    });
});
