import type { AppError } from '@enonic/ui-utils';
import { type ResultAsync, okAsync } from 'neverthrow';
import { type AccessControlList } from '../../../../../app/access/AccessControlList';
import { type ContentId } from '../../../../../app/content/ContentId';
import { Access } from '../../../../../app/security/Access';
import { AccessHelper } from '../../../../../app/security/AccessHelper';
import { ProjectHelper } from '../../../../../app/settings/data/project/ProjectHelper';
import { getActiveProject } from '../../../../entities/project/activeProject.store';
import { fetchContentPermissions } from '../../../../features/permissions/api/permissions.api';
import {
    getUserPrincipalKeys,
    isAdmin,
    isContentAdmin,
    isContentExpert,
} from '../../../../shared/lib/cms/security/auth';

function hasFullAccess(permissions: AccessControlList): boolean {
    const userKeys = getUserPrincipalKeys().map(String);

    return permissions
        .getEntries()
        .filter((entry) => AccessHelper.getAccessValueFromPermissions(entry.getAllowedPermissions()) === Access.FULL)
        .some((entry) => userKeys.includes(entry.getPrincipalKey().toString()));
}

/**
 * Whether the user may edit the settings of the content: an administrator, a content expert or the project owner
 * always may, anyone else needs full access to the content itself.
 */
export function canEditContentSettings(contentId: ContentId): ResultAsync<boolean, AppError> {
    const hasRole =
        isAdmin() || isContentAdmin() || isContentExpert() || ProjectHelper.isProjectOwner(getActiveProject());
    if (hasRole) return okAsync(true);

    return fetchContentPermissions(contentId).map(hasFullAccess);
}
