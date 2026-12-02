import { FieldRegistryProvider } from '@enonic/lib-admin-ui/form2';
import { useStore } from '@nanostores/preact';
import { type ReactElement, useMemo } from 'react';
import { DescriptorBasedComponent } from '../../../../../../../app/page/region/DescriptorBasedComponent';
import { FormRenderer } from '../../../../../../features/shared/form/FormRenderer';
import { $savedRevision } from '../../../../../../features/shared/form/savedRevision.store';
import { getAiFieldRegistry } from '../../../../../../features/ai/ai.field-registry';
import { $inspectedItem, $inspectedPath, $isPageLocked } from '../../../../model/page-editor';
import { $componentConfigDescriptor } from '../../../../model/component-inspection.store';
import { useInspectFormTracking } from '../useInspectFormTracking';
import { ComponentDescriptorSelector } from './ComponentDescriptorSelector';

type ComponentInspectionPanelProps = {
    componentType: 'part' | 'layout';
};

const COMPONENT_INSPECTION_PANEL_NAME = 'ComponentInspectionPanel';

export const ComponentInspectionPanel = ({ componentType }: ComponentInspectionPanelProps): ReactElement | null => {
    const item = useStore($inspectedItem);
    const inspectedPath = useStore($inspectedPath);
    const isPageLocked = useStore($isPageLocked);
    const descriptor = useStore($componentConfigDescriptor);
    const savedRevision = useStore($savedRevision);

    const isDescriptorComponent = item instanceof DescriptorBasedComponent;
    const hasDescriptor = isDescriptorComponent && item.hasDescriptor();
    const configForm = descriptor?.getConfig() ?? null;
    const configRoot = hasDescriptor ? (item.getConfig()?.getRoot() ?? null) : null;
    const applicationKey = hasDescriptor ? item.getDescriptorKey().getApplicationKey() : undefined;
    const fieldRegistry = useMemo(() => getAiFieldRegistry('page'), []);

    // Component may share descriptor key, so make it unique
    const formKey = hasDescriptor ? `${inspectedPath ?? ''}::${item.getDescriptorKey()?.toString() ?? ''}` : undefined;

    useInspectFormTracking(configForm, configRoot);

    if (!isDescriptorComponent) return null;

    return (
        <div data-component={COMPONENT_INSPECTION_PANEL_NAME} className="flex flex-col gap-5">
            <div className="flex flex-col -mx-5 p-5 bg-surface-primary gap-5">
                <ComponentDescriptorSelector componentType={componentType} />
            </div>

            {hasDescriptor && configForm && configRoot && (
                <FieldRegistryProvider registry={fieldRegistry}>
                    <FormRenderer
                        key={formKey}
                        form={configForm}
                        propertySet={configRoot}
                        enabled={!isPageLocked}
                        applicationKey={applicationKey}
                        savedRevision={savedRevision}
                    />
                </FieldRegistryProvider>
            )}
        </div>
    );
};

ComponentInspectionPanel.displayName = COMPONENT_INSPECTION_PANEL_NAME;
