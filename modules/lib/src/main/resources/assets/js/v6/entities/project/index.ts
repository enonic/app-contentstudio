import { computed } from 'nanostores';
import { $activeProject as $_activeProjectAtom } from './activeProject.store';

export { useProjectLanguage } from './useProjectLanguage';

export {
    $activeProjectName,
    getActiveProject,
    getActiveProjectName,
    isProjectInitialized,
    onActiveProjectChanged,
} from './activeProject.store';
export {
    $hasMultipleProjects,
    $projects,
    $noProjectMode,
    clearPendingDeletedProject,
    getRequestProjectId,
    isActiveProject,
    markPendingDeletedProject,
    onNoProjectsAvailable,
    reloadProjects,
    selectProject,
    upsertProject,
} from './projects.store';

//
// * Read-only views
//
// Atoms stay private to the slice; writes go through commands.
//

export const $activeProject = computed($_activeProjectAtom, (value) => value);
