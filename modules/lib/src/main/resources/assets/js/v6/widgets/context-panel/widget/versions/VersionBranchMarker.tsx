import { Tooltip } from '@enonic/ui';
import { type ReactElement, useRef } from 'react';
import { useContentRowFocus } from '../../../../shared/lib/hooks/useContentRowFocus';
import type { VersionBranch } from './labels';

const VERSION_BRANCH_MARKER_NAME = 'VersionBranchMarker';

// Compact (D)/(M) tag whose tooltip names the target branch (draft/master).
export const VersionBranchMarker = ({ branch }: { branch: VersionBranch }): ReactElement => {
    const anchorRef = useRef<HTMLSpanElement>(null);
    const { focusTarget, disabled } = useContentRowFocus(anchorRef);

    return (
        <Tooltip
            value={branch}
            virtualFocus={focusTarget != null}
            focusDelay={500}
            delay={300}
            disabled={disabled}
            side="top"
        >
            <span
                ref={anchorRef}
                data-component={VERSION_BRANCH_MARKER_NAME}
                className="inline-flex text-subtle text-sm font-semibold"
            >
                ({branch.charAt(0).toUpperCase()})
            </span>
        </Tooltip>
    );
};

VersionBranchMarker.displayName = VERSION_BRANCH_MARKER_NAME;
