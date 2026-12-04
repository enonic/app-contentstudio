import { useStore } from '@nanostores/preact';
import { type ReactElement } from 'react';
import { useI18n } from '../../../shared/lib/hooks/useI18n';
import { getCurrentUser } from '../../../shared/lib/cms/security/auth';
import { LegacyElement } from '../../../shared/ui/LegacyElement';
import { cancelContentFilterDependency, exportContentFilterSearch } from '../model/contentFilter.service';
import { $contentFilterAggregations, $contentFilterDependency, $contentFilterHits } from '../model/contentFilter.store';
import { MODIFIED_BY_AGGREGATION, OWNER_AGGREGATION } from '../model/contentFilterQuery';
import { BrowseDependencies } from './BrowseDependencies';
import { BrowseFilter } from './BrowseFilter';

const BROWSE_FILTER_PANEL_NAME = 'BrowseFilterPanel';

export const BrowseFilterPanel = (): ReactElement => {
    const hits = useStore($contentFilterHits);
    const aggregations = useStore($contentFilterAggregations);
    const dependency = useStore($contentFilterDependency);

    const exportLabel = useI18n('action.export');

    const currentUserKey = getCurrentUser()?.key;
    const idsToKeepOnTop = currentUserKey ? [currentUserKey] : [];
    const filterableAggregations = [
        { name: OWNER_AGGREGATION, idsToKeepOnTop },
        { name: MODIFIED_BY_AGGREGATION, idsToKeepOnTop },
    ];
    const exportOptions = { label: exportLabel, action: exportContentFilterSearch };

    return (
        <div
            data-component={BROWSE_FILTER_PANEL_NAME}
            className="size-full overflow-y-auto bg-surface-neutral text-main"
        >
            <BrowseDependencies
                item={dependency?.item}
                inbound={dependency?.inbound}
                onCancelClick={cancelContentFilterDependency}
            />
            <div className="px-5 py-3">
                <BrowseFilter
                    hits={hits}
                    bucketAggregations={aggregations}
                    filterableAggregations={filterableAggregations}
                    exportOptions={exportOptions}
                />
            </div>
        </div>
    );
};

BrowseFilterPanel.displayName = BROWSE_FILTER_PANEL_NAME;

export class BrowseFilterPanelElement extends LegacyElement<typeof BrowseFilterPanel> {
    constructor() {
        super({}, BrowseFilterPanel);
    }
}

//
// * BrowseMobileDependencies
//

/** The dependency of the filter, shown above the tree while the filter panel is closed on mobile. */
export const BrowseMobileDependencies = (): ReactElement => {
    const dependency = useStore($contentFilterDependency);

    return (
        <BrowseDependencies
            item={dependency?.item}
            inbound={dependency?.inbound}
            onCancelClick={cancelContentFilterDependency}
            mobileOnly
        />
    );
};

BrowseMobileDependencies.displayName = 'BrowseMobileDependencies';

export class BrowseMobileDependenciesElement extends LegacyElement<typeof BrowseMobileDependencies> {
    constructor() {
        super({}, BrowseMobileDependencies);
    }
}
