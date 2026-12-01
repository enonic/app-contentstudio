// Assign to field of the publication dialog's second step: the users to assign the
// publish request to. Behind a checkbox while assigning is a choice; without one when it is
// the only way on.

import { Checkbox } from '@enonic/ui';
import { useStore } from '@nanostores/preact';
import { type ReactElement, useId } from 'react';
import { useI18n } from '../../../../shared/lib/hooks/useI18n';
import { PrincipalSelector, usePrincipalSearch, usePrincipalSelection } from '../../../shared/selectors/principal';
import { setPublicationAssignChecked, setPublicationAssignees } from '../../model/commands/fields';
import {
    $isPublicationAssignOpen,
    $publicationFieldStates,
    $publicationFields,
} from '../../model/publicationFields.store';
import { PublicationFieldLabel } from './PublicationFieldLabel';

const PUBLICATION_ASSIGN_FIELD_NAME = 'PublicationAssignField';

export const PublicationAssignField = (): ReactElement => {
    const { assignChecked } = useStore($publicationFields, { keys: ['assignChecked'] });
    const { assign } = useStore($publicationFieldStates);
    const isOpen = useStore($isPublicationAssignOpen);

    const helpId = useId();

    const label = useI18n('dialog.publication.assign');
    const helpText = useI18n('dialog.publication.assign.help');

    if (assign.required) {
        return (
            <div data-component={PUBLICATION_ASSIGN_FIELD_NAME} className="flex flex-col gap-2">
                <PublicationFieldLabel label={label} helpText={helpText} required />
                <AssigneesSelector />
            </div>
        );
    }

    return (
        <div data-component={PUBLICATION_ASSIGN_FIELD_NAME} className="flex flex-col gap-2.5">
            <div className="flex flex-col gap-1">
                <Checkbox
                    className="font-semibold"
                    checked={assignChecked}
                    onCheckedChange={(checked) => setPublicationAssignChecked(checked === true)}
                    label={label}
                    aria-describedby={helpId}
                />
                {/* ? Indented by the box of the checkbox and the gap after it, as the selector below. */}
                <p id={helpId} className="pl-6 text-sm text-subtle">
                    {helpText}
                </p>
            </div>

            {isOpen && <AssigneesSelector className="pl-6" />}
        </div>
    );
};

PublicationAssignField.displayName = PUBLICATION_ASSIGN_FIELD_NAME;

// *
// * Internal
// *

type AssigneesSelectorProps = {
    className?: string;
};

// The selector of the assignees. Apart from the field, so the users load only once it shows.
function AssigneesSelector({ className }: AssigneesSelectorProps): ReactElement {
    const { assigneeIds } = useStore($publicationFields, { keys: ['assigneeIds'] });

    const { options, handleSearchChange } = usePrincipalSearch();
    const selectedOptions = usePrincipalSelection({ principalIds: assigneeIds });

    const assigneesLabel = useI18n('field.assignees');
    const applyLabel = useI18n('action.apply');
    const noResultsLabel = useI18n('dialog.search.result.noResults');

    return (
        <PrincipalSelector
            className={className}
            ariaLabel={assigneesLabel}
            options={options}
            selectedOptions={selectedOptions}
            selection={assigneeIds}
            applyLabel={applyLabel}
            emptyLabel={noResultsLabel}
            onSelectionChange={setPublicationAssignees}
            onSearchChange={handleSearchChange}
        />
    );
}
