import { AppError } from '@enonic/ui-utils';
import { errAsync, okAsync } from 'neverthrow';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ContentId } from '../../../../../app/content/ContentId';
import { Permission } from '../../../../shared/lib/cms/permissions/Permission';

const mocks = vi.hoisted(() => ({
    roles: { admin: false, contentAdmin: false, contentExpert: false, projectOwner: false },
    fetchContentPermissions: vi.fn(),
}));

vi.mock('../../../../shared/lib/cms/security/auth', () => ({
    isAdmin: () => mocks.roles.admin,
    isContentAdmin: () => mocks.roles.contentAdmin,
    isContentExpert: () => mocks.roles.contentExpert,
    getUserPrincipalKeys: () => ['user:system:me', 'role:cms.cm.app'],
}));
vi.mock('../../../../../app/settings/data/project/ProjectHelper', () => ({
    ProjectHelper: { isProjectOwner: () => mocks.roles.projectOwner },
}));
vi.mock('../../../../entities/project/activeProject.store', () => ({ getActiveProject: () => ({}) }));
vi.mock('../../../../features/permissions/api/permissions.api', () => ({
    fetchContentPermissions: mocks.fetchContentPermissions,
}));

import { canEditContentSettings } from './contentSettingsAccess';

const CONTENT_ID = { toString: () => 'id-1' } as unknown as ContentId;

const FULL = [
    Permission.READ,
    Permission.CREATE,
    Permission.MODIFY,
    Permission.DELETE,
    Permission.PUBLISH,
    Permission.READ_PERMISSIONS,
    Permission.WRITE_PERMISSIONS,
];

const permissions = (entries: [key: string, allowed: Permission[]][]): unknown => ({
    getEntries: () =>
        entries.map(([key, allowed]) => ({
            getPrincipalKey: () => ({ toString: () => key }),
            getAllowedPermissions: () => allowed,
        })),
});

describe('canEditContentSettings', () => {
    beforeEach(() => {
        mocks.roles = { admin: false, contentAdmin: false, contentExpert: false, projectOwner: false };
        mocks.fetchContentPermissions.mockReset();
    });

    it.each(['admin', 'contentAdmin', 'contentExpert', 'projectOwner'] as const)(
        'should allow %s without asking for the content permissions',
        async (role) => {
            mocks.roles[role] = true;

            const result = await canEditContentSettings(CONTENT_ID);

            expect(result._unsafeUnwrap()).toBe(true);
            expect(mocks.fetchContentPermissions).not.toHaveBeenCalled();
        },
    );

    it('should allow a user who has full access to the content, directly or through a role', async () => {
        mocks.fetchContentPermissions.mockReturnValue(okAsync(permissions([['role:cms.cm.app', FULL]])));

        const result = await canEditContentSettings(CONTENT_ID);

        expect(result._unsafeUnwrap()).toBe(true);
        expect(mocks.fetchContentPermissions).toHaveBeenCalledExactlyOnceWith(CONTENT_ID);
    });

    it('should not allow a user with less than full access, or when only others have it', async () => {
        mocks.fetchContentPermissions.mockReturnValue(
            okAsync(
                permissions([
                    ['user:system:me', [Permission.READ, Permission.MODIFY]],
                    ['user:system:other', FULL],
                ]),
            ),
        );

        const result = await canEditContentSettings(CONTENT_ID);

        expect(result._unsafeUnwrap()).toBe(false);
    });

    it('should fail when the permissions cannot be fetched', async () => {
        const failure = new AppError('Permissions failed');
        mocks.fetchContentPermissions.mockReturnValue(errAsync(failure));

        const result = await canEditContentSettings(CONTENT_ID);

        expect(result._unsafeUnwrapErr()).toBe(failure);
    });
});
