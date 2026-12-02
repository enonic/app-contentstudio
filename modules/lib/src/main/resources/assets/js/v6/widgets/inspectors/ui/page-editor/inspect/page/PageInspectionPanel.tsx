import { FieldRegistryProvider } from '@enonic/lib-admin-ui/form2';
import { Button } from '@enonic/ui';
import { useStore } from '@nanostores/preact';
import { type ReactElement, useCallback, useMemo, useState } from 'react';
import { useI18n } from '../../../../../../shared/lib/hooks/useI18n';
import { ConfirmationDialog } from '../../../../../../shared/ui/dialogs/ConfirmationDialog';
import { EditLockOverlay } from '../../../../../../shared/ui/EditLockOverlay';
import { FormRenderer } from '../../../../../../features/shared/form/FormRenderer';
import { $savedRevision } from '../../../../../../features/shared/form/savedRevision.store';
import { getAiFieldRegistry } from '../../../../../../features/ai/ai.field-registry';
import {
    $contentContext,
    $isPageLocked,
    bumpInsertTabActivateNonce,
    requestCustomizePage,
    usePageState,
} from '../../../../model/page-editor';
import {
    $isCustomizeVisible,
    $isPageInspectionEmpty,
    $pageConfigDescriptor,
} from '../../../../model/page-inspection.store';
import { $wizardReadOnly } from '../../../../../../pages/wizard/model/wizardContent.store';
import { useInspectFormTracking } from '../useInspectFormTracking';
import { PageControllerSelector } from './PageControllerSelector';

type ConfirmDialogState = {
    question: string;
    onConfirm: () => void;
};

const PAGE_INSPECTION_PANEL_NAME = 'PageInspectionPanel';

export const PageInspectionPanel = (): ReactElement => {
    const page = usePageState();
    const ctx = useStore($contentContext);
    const isPageLocked = useStore($isPageLocked);
    const descriptor = useStore($pageConfigDescriptor);
    const isCustomizeVisible = useStore($isCustomizeVisible);
    const isEmpty = useStore($isPageInspectionEmpty);
    const readOnly = useStore($wizardReadOnly);
    const savedRevision = useStore($savedRevision);

    const customizeLabel = useI18n('action.page.customize');
    const customizeQuestion = useI18n('dialog.page.customize.confirmation');
    const noTemplatesLabel = useI18n('text.notemplatesorblocks');

    const [confirmDialog, setConfirmDialog] = useState<ConfirmDialogState | null>(null);

    const handleCustomize = useCallback((): void => {
        setConfirmDialog({
            question: customizeQuestion,
            onConfirm: () => {
                requestCustomizePage();
                bumpInsertTabActivateNonce();
            },
        });
    }, [customizeQuestion]);

    const hasController = page?.hasController() ?? false;
    const configForm = descriptor?.getConfig() ?? null;
    const configRoot = hasController ? (page?.getConfig()?.getRoot() ?? null) : null;
    const fieldRegistry = useMemo(() => getAiFieldRegistry('page'), []);

    useInspectFormTracking(configForm, configRoot);

    if (isEmpty) {
        return (
            <div data-component={PAGE_INSPECTION_PANEL_NAME} className="flex flex-col -mx-5 p-5 bg-surface-primary">
                <p className="text-sm text-subtle">{noTemplatesLabel}</p>
            </div>
        );
    }

    return (
        <div data-component={PAGE_INSPECTION_PANEL_NAME} className="flex flex-col gap-5">
            <EditLockOverlay locked={readOnly} contentClassName="flex flex-col gap-5">
                <div className="flex flex-col -mx-5 p-5 bg-surface-primary gap-5">
                    <PageControllerSelector />

                    {isCustomizeVisible && (
                        <Button label={customizeLabel} variant="outline" onClick={handleCustomize} className="w-full" />
                    )}
                </div>

                {hasController && configForm && configRoot && (
                    <FieldRegistryProvider registry={fieldRegistry}>
                        <FormRenderer
                            form={configForm}
                            propertySet={configRoot}
                            enabled={!isPageLocked}
                            applicationKey={ctx?.applicationKey ?? undefined}
                            savedRevision={savedRevision}
                        />
                    </FieldRegistryProvider>
                )}
            </EditLockOverlay>

            <ConfirmationDialog.Root
                open={confirmDialog != null}
                onOpenChange={(open) => {
                    if (!open) setConfirmDialog(null);
                }}
            >
                {confirmDialog && (
                    <ConfirmationDialog.Portal>
                        <ConfirmationDialog.Overlay />
                        <ConfirmationDialog.Content>
                            <ConfirmationDialog.Body>{confirmDialog.question}</ConfirmationDialog.Body>
                            <ConfirmationDialog.Footer
                                onConfirm={() => {
                                    confirmDialog.onConfirm();
                                    setConfirmDialog(null);
                                }}
                                onCancel={() => setConfirmDialog(null)}
                            />
                        </ConfirmationDialog.Content>
                    </ConfirmationDialog.Portal>
                )}
            </ConfirmationDialog.Root>
        </div>
    );
};

PageInspectionPanel.displayName = PAGE_INSPECTION_PANEL_NAME;
