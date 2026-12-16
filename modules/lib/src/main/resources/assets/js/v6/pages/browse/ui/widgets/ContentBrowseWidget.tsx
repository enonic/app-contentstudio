import { useStore } from '@nanostores/preact';
import { type ReactElement, useEffect } from 'react';
import { $keyBindingsShelved } from '../../../../shared/app-state/keyBindingsShelved.store';
import { watchProjectAvailability } from '../../model/browseRoute.service';
import { BrowseToolbar } from '../BrowseToolbar';
import { BrowseLayout } from '../layout/BrowseLayout';
import { useBrowseShortcuts } from '../useBrowseShortcuts';

const CONTENT_BROWSE_WIDGET_NAME = 'ContentBrowseWidget';

export type ContentBrowseWidgetProps = {
    active: boolean;
};

export const ContentBrowseWidget = ({ active }: ContentBrowseWidgetProps): ReactElement => {
    const shelved = useStore($keyBindingsShelved);

    // The shortcuts bind only while this widget is the visible one, and never while a dialog has the bindings shelved.
    useBrowseShortcuts(active && !shelved);

    useEffect(() => watchProjectAvailability(), []);

    return (
        <div data-component={CONTENT_BROWSE_WIDGET_NAME} className="relative size-full overflow-hidden">
            <BrowseToolbar />
            <BrowseLayout />
        </div>
    );
};

ContentBrowseWidget.displayName = CONTENT_BROWSE_WIDGET_NAME;
