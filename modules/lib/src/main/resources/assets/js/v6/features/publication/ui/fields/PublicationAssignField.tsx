// Assign to field of the publication dialog's second step: the users to assign the
// publish request to. Behind a checkbox while assigning is a choice; without one when it is
// the only way on.

import { Checkbox } from '@enonic/ui';
import { useStore } from '@nanostores/preact';
import { type ReactElement, useId } from 'react';
import { useI18n } from '../../../../shared/lib/hooks/useI18n';
import { type PrincipalOption, PrincipalTagSelector, usePrincipalSearch } from '../../../shared/selectors/principal';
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
                <PublicationFieldLabel label={label} helpText={helpText} required helpId={helpId} />
                <AssigneesSelector required helpId={helpId} />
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
    required?: boolean;
    /** Id of the help line, when the selector is the control it describes. */
    helpId?: string;
    className?: string;
};

// The selector of the assignees. Apart from the field, so the users load only once it shows.
function AssigneesSelector({ required, helpId, className }: AssigneesSelectorProps): ReactElement {
    const { assigneeIds, assignees } = useStore($publicationFields, { keys: ['assigneeIds', 'assignees'] });

    const { options, query, handleSearchChange } = usePrincipalSearch({ scope: 'assignees' });

    const assigneesLabel = useI18n('field.assignees');
    const placeholder = useI18n('dialog.publication.assign.placeholder');
    const noResultsLabel = useI18n('dialog.search.result.noResults');

    return (
        <PrincipalTagSelector
            className={className}
            ariaLabel={assigneesLabel}
            ariaRequired={required}
            ariaDescribedBy={helpId}
            options={options}
            optionsQuery={query}
            selectedOptions={assignees}
            selection={assigneeIds}
            placeholder={placeholder}
            emptyLabel={noResultsLabel}
            onSelectionChange={(ids) => setPublicationAssignees(findOptions(ids, [...assignees, ...options]))}
            onSearchChange={handleSearchChange}
        />
    );
}

// The selector hands back keys. Each one was picked from the users listed or was picked
// before, so its name is known here, and is kept with it. A key that is not: named by itself.
function findOptions(ids: readonly string[], known: PrincipalOption[]): PrincipalOption[] {
    return ids.map((id) => known.find((option) => option.id === id) ?? { id, label: id });
}
