// Warning shown while the dependency selection has changes that are not applied yet.
// Apply resolves the dependencies again with them; Cancel drops them.

import { type ReactElement } from 'react';
import { useI18n } from '../../../../shared/lib/hooks/useI18n';
import { StatusIcon } from '../../../../shared/ui/icons/StatusIcon';
import { applyPublicationSelection, cancelPublicationSelection } from '../../model/commands/selection';
import { PublicationStatusEntry, PublicationStatusEntryButton } from './PublicationStatusEntry';

const PUBLICATION_APPLY_WARNING_NAME = 'PublicationApplyWarning';

const BUTTON_CLASS_NAME = '[--color-ring-offset:var(--color-surface-info)]';

export const PublicationApplyWarning = (): ReactElement => {
    const text = useI18n('dialog.state.editing');
    const applyLabel = useI18n('action.apply');
    const cancelLabel = useI18n('action.cancel');

    return (
        <PublicationStatusEntry data-component={PUBLICATION_APPLY_WARNING_NAME} className="bg-surface-info">
            <StatusIcon className="size-6" status="info" />
            <span className="text-sm font-semibold">{text}</span>
            <PublicationStatusEntryButton className={BUTTON_CLASS_NAME} onClick={applyPublicationSelection}>
                {applyLabel}
            </PublicationStatusEntryButton>
            <PublicationStatusEntryButton className={BUTTON_CLASS_NAME} onClick={cancelPublicationSelection}>
                {cancelLabel}
            </PublicationStatusEntryButton>
        </PublicationStatusEntry>
    );
};

PublicationApplyWarning.displayName = PUBLICATION_APPLY_WARNING_NAME;
