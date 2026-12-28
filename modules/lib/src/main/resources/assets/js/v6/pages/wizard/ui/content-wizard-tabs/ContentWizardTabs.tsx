import { TabContent } from '../../../../shared/ui/TabContent';
import { Tab } from '@enonic/ui';
import { useStore } from '@nanostores/preact';
import { type ReactElement, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useI18n } from '../../../../shared/lib/hooks/useI18n';
import {
    $contentTypeDisplayName,
    $displayName,
    $hasPage,
    $isContentFormExpanded,
    $mixinsTabs,
    toggleContentFormExpanded,
} from '../../model/wizardContent.store';
import { $invalidTabs, $validationVisibility } from '../../model/wizardValidation.store';
import { CollapsedFormPanel } from './CollapsedFormPanel';
import { ContentForm } from './ContentForm';
import { MixinView } from './MixinView';
import { ToggleFormButton } from './ToggleFormButton';
import { PageComponentsView } from './page-components/PageComponentsView';

type ContentWizardTabsProps = {
    tabListAction?: ReactElement;
};

const CONTENT_WIZARD_TABS_NAME = 'ContentWizardTabs';

export const ContentWizardTabs = ({ tabListAction }: ContentWizardTabsProps): ReactElement => {
    const isExpanded = useStore($isContentFormExpanded);
    const contentTypeDisplayName = useStore($contentTypeDisplayName);
    const displayName = useStore($displayName);
    const hasPage = useStore($hasPage);
    const xDataTabs = useStore($mixinsTabs);
    const invalidTabs = useStore($invalidTabs);
    const validationVisibility = useStore($validationVisibility);
    const pageTabLabel = useI18n('field.page');
    const [activeTab, setActiveTab] = useState('content');
    const toggleFormButtonRef = useRef<HTMLButtonElement>(null);
    const restoreToggleFocusRef = useRef(false);
    const restoreToggleFocusFrameRef = useRef(0);
    const showErrors = validationVisibility === 'all';

    const handleToggleForm = useCallback((): void => {
        restoreToggleFocusRef.current = true;
        toggleContentFormExpanded();
    }, []);

    useLayoutEffect(() => {
        if (!restoreToggleFocusRef.current) {
            return;
        }

        restoreToggleFocusRef.current = false;
        toggleFormButtonRef.current?.focus();
        cancelAnimationFrame(restoreToggleFocusFrameRef.current);
        restoreToggleFocusFrameRef.current = requestAnimationFrame(() => toggleFormButtonRef.current?.focus());
    }, [isExpanded]);

    useEffect(() => () => cancelAnimationFrame(restoreToggleFocusFrameRef.current), []);

    useEffect(() => {
        const validTabs = ['content', ...(hasPage ? ['page'] : []), ...xDataTabs.map((tab) => tab.name)];
        if (!validTabs.includes(activeTab)) {
            setActiveTab('content');
        }
    }, [hasPage, xDataTabs, activeTab]);

    if (!isExpanded) {
        return (
            <CollapsedFormPanel
                data-component={CONTENT_WIZARD_TABS_NAME}
                displayName={displayName || contentTypeDisplayName}
                onToggleForm={handleToggleForm}
                toggleButtonRef={toggleFormButtonRef}
            />
        );
    }

    return (
        <Tab.Root
            data-component={CONTENT_WIZARD_TABS_NAME}
            value={activeTab}
            onValueChange={setActiveTab}
            autoFocusTrigger={!restoreToggleFocusRef.current}
            className="flex flex-col gap-7.5"
        >
            <div className="flex items-center gap-1.5">
                <Tab.ListOverflow className="min-w-0 flex-1">
                    <Tab.List>
                        <Tab.DefaultTrigger value="content" error={showErrors && invalidTabs.has('content')}>
                            {contentTypeDisplayName}
                        </Tab.DefaultTrigger>
                        {hasPage && (
                            <Tab.DefaultTrigger value="page" error={showErrors && invalidTabs.has('page')}>
                                {pageTabLabel}
                            </Tab.DefaultTrigger>
                        )}
                        {xDataTabs.map((tab) => (
                            <Tab.DefaultTrigger
                                key={tab.name}
                                value={tab.name}
                                error={tab.unknown || (showErrors && invalidTabs.has(tab.name))}
                            >
                                {tab.title}
                            </Tab.DefaultTrigger>
                        ))}
                    </Tab.List>
                </Tab.ListOverflow>
                {tabListAction}
                <ToggleFormButton ref={toggleFormButtonRef} onToggle={handleToggleForm} />
            </div>

            <TabContent value="content">
                <h2 className="sr-only">{contentTypeDisplayName}</h2>
                <ContentForm />
            </TabContent>

            {hasPage && (
                <TabContent value="page">
                    <h2 className="sr-only">{pageTabLabel}</h2>
                    <PageComponentsView showTitle />
                </TabContent>
            )}

            {xDataTabs.map((tab) => (
                <TabContent key={tab.name} value={tab.name}>
                    <h2 className="sr-only">{tab.title}</h2>
                    <MixinView mixinName={tab.name} />
                </TabContent>
            ))}
        </Tab.Root>
    );
};

ContentWizardTabs.displayName = CONTENT_WIZARD_TABS_NAME;
