import { Button, IconButton, Separator, Tooltip } from '@enonic/ui';
import { useStore } from '@nanostores/preact';
import { Copy } from 'lucide-react';
import { type ReactElement, useCallback, useEffect, useRef, useState } from 'react';
import { useI18n } from '../../../../shared/lib/hooks/useI18n';
import { handleError } from '../../../../shared/notifications';
import { EditPropertiesDialog } from '../../../../features/edit-properties/ui/EditPropertiesDialog';
import { $contextContent } from '../../model/contextContent.store';
import {
    closeEditPropertiesDialog,
    openEditPropertiesDialog,
} from '../../../../features/edit-properties/model/editPropertiesDialog.store';

import { type ContentProperty } from './ContentProperty';
import { getKnownPrincipalNames, loadPrincipalNames } from './contentPrincipalNames';
import { createContentInfoProperties, getContentPrincipalKeys } from './contentProperties';
import { canEditContentSettings } from './contentSettingsAccess';

const DETAILS_WIDGET_INFO_SECTION_NAME = 'DetailsWidgetInfoSection';

export const DetailsWidgetInfoSection = (): ReactElement => {
    const copyToClipboard = useCallback((text: string): void => {
        void navigator?.clipboard?.writeText(text);
    }, []);
    const content = useStore($contextContent);
    const [properties, setProperties] = useState<ContentProperty[]>([]);
    const [canEditSettings, setCanEditSettings] = useState(false);

    const titleText = useI18n('field.contextPanel.details.sections.info');
    const editSettingsLabel = useI18n('field.contextPanel.details.sections.info.editSettings');
    const copyTooltip = useI18n('field.contextPanel.details.sections.info.copy');
    const contentId = content?.getContentId()?.toString();

    const prevContentId = useRef<string | undefined>(undefined);

    useEffect(() => {
        if (!content) {
            setProperties([]);
            setCanEditSettings(false);
            closeEditPropertiesDialog();
            prevContentId.current = undefined;
            return;
        }

        if (prevContentId.current !== contentId) {
            if (prevContentId.current) closeEditPropertiesDialog();
            setCanEditSettings(false);
        }
        prevContentId.current = contentId;

        setProperties(createContentInfoProperties(content, getKnownPrincipalNames()));

        // ? A newer content may be selected before the answers arrive.
        let isCurrent = true;

        void loadPrincipalNames(getContentPrincipalKeys(content)).match(
            (names) => {
                if (isCurrent) setProperties(createContentInfoProperties(content, names));
            },
            (error) => {
                if (isCurrent) handleError(error);
            },
        );

        void canEditContentSettings(content.getContentId()).match(
            (canEdit) => {
                if (isCurrent) setCanEditSettings(canEdit);
            },
            (error) => {
                if (!isCurrent) return;
                setCanEditSettings(false);
                handleError(error);
            },
        );

        return () => {
            isCurrent = false;
        };
    }, [content, contentId]);

    const renderPropertyRow = useCallback(
        ({ id, label, value: displayName, title = '' }: ContentProperty): ReactElement => {
            const isId = id === 'id';

            return (
                <div key={id} className="contents">
                    <dt className="text-xs text-subtle">{label}</dt>
                    <dd className="flex items-center justify-between gap-2 overflow-hidden">
                        <span className="text-xs truncate" title={title}>
                            {displayName}
                        </span>
                        {isId && (
                            <Tooltip delay={150} value={copyTooltip} side="left">
                                <IconButton
                                    className="size-4 shrink-0"
                                    size="sm"
                                    icon={Copy}
                                    iconSize={14}
                                    aria-label={copyTooltip}
                                    onClick={() => copyToClipboard(displayName)}
                                />
                            </Tooltip>
                        )}
                    </dd>
                </div>
            );
        },
        [copyTooltip],
    );

    if (!content) return null;

    return (
        <section data-component={DETAILS_WIDGET_INFO_SECTION_NAME} className="flex flex-col gap-5">
            <Separator label={titleText} />

            <dl className="grid grid-cols-[max-content_1fr] items-center gap-x-7.5 gap-y-2.5">
                {properties.map(renderPropertyRow)}
            </dl>

            <Button
                className="self-end"
                size="sm"
                variant="outline"
                label={editSettingsLabel}
                onClick={() => {
                    if (content) {
                        openEditPropertiesDialog(content);
                    }
                }}
                disabled={!canEditSettings}
            />

            <EditPropertiesDialog />
        </section>
    );
};

DetailsWidgetInfoSection.displayName = DETAILS_WIDGET_INFO_SECTION_NAME;
