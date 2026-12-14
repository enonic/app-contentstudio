// Commands that change which of the listed dependencies are included.
// A change is only staged on screen; the server takes it into account once it is applied.

import type { ContentId } from '../../../../../app/content/ContentId';
import { nextDependantExclusions } from '../../../../shared/lib/cms/content/dependantsSelection';
import { withIdExcluded } from '../../../../shared/lib/cms/content/draftSelection';
import { hasContentIdInIds } from '../../../../shared/lib/cms/content/ids';
import {
    $isPublicationSelectionSynced,
    $publicationDependantsSelection,
    $publicationDialog,
} from '../publicationDialog.store';
import { loadPublicationDialogData } from './load';

/** Includes or excludes one dependency. A required one always stays included. */
export function setPublicationDependantIncluded(id: ContentId, included: boolean): void {
    const { excludedDependantIds, requiredDependantIds } = $publicationDialog.get();
    if (hasContentIdInIds(id, requiredDependantIds)) return;

    const next = withIdExcluded(excludedDependantIds, id, !included);
    if (next === excludedDependantIds) return;

    $publicationDialog.setKey('excludedDependantIds', next);
}

/** Excludes every dependency that is not required when all are included; otherwise includes them all. */
export function togglePublicationDependantsSelection(): void {
    const selection = $publicationDependantsSelection.get();
    if (selection.selectableIds.length === 0) return;

    const { excludedDependantIds } = $publicationDialog.get();

    $publicationDialog.setKey('excludedDependantIds', nextDependantExclusions(selection, excludedDependantIds));
}

/** Applies the staged selection and resolves the dependencies again with it. */
export function applyPublicationSelection(): void {
    if ($isPublicationSelectionSynced.get()) return;

    const { excludedDependantIds } = $publicationDialog.get();
    $publicationDialog.setKey('appliedExcludedDependantIds', excludedDependantIds);

    void loadPublicationDialogData();
}

/** Drops the staged selection and shows the applied one again. */
export function cancelPublicationSelection(): void {
    if ($isPublicationSelectionSynced.get()) return;

    const { appliedExcludedDependantIds } = $publicationDialog.get();
    $publicationDialog.setKey('excludedDependantIds', appliedExcludedDependantIds);
}

/** Shows or hides the dependencies that are applied as excluded. */
export function togglePublicationShowExcluded(): void {
    $publicationDialog.setKey('showExcluded', !$publicationDialog.get().showExcluded);
}
