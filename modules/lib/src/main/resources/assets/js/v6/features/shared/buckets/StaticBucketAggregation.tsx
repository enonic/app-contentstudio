import { type Bucket } from './Bucket';
import { type BucketAggregation } from './BucketAggregation';
import { Button, Checkbox, CheckboxChecked, useControlledState } from '@enonic/ui';
import { ReactElement, useCallback, useMemo } from 'react';
import { useI18n } from '../../../shared/lib/hooks/useI18n';
import { buildKey } from '../../../shared/lib/format/keys';

export type StaticBucketAggregationProps = {
    aggregation: BucketAggregation;
    selection?: Bucket[];
    onSelectionChange?: (selection: Bucket[]) => void;
    showAll?: boolean;
    showMoreLabel?: string;
    showLessLabel?: string;
    maxVisibleBuckets?: number;
};

export const StaticBucketAggregation = ({
    aggregation,
    selection,
    onSelectionChange,
    showAll,
    showMoreLabel = useI18n('action.show.more'),
    showLessLabel = useI18n('action.show.less'),
    maxVisibleBuckets = 5,
}: StaticBucketAggregationProps): ReactElement => {
    const [showAllState, setShowAllState] = useControlledState(showAll, false);
    const handleShowMoreLessClick = () => {
        setShowAllState(!showAllState);
    };

    const [selectionState, setSelectionState] = useControlledState(selection, [], onSelectionChange);
    const isSelected = (bucket: Bucket) => selectionState.some((b) => b.key === bucket.key);

    const buckets = aggregation.buckets.filter((b) => b.docCount > 0);
    const visibleBuckets = showAllState ? buckets : buckets.slice(0, maxVisibleBuckets);
    const hasHiddenBuckets = buckets.length > maxVisibleBuckets;

    const handleSelectionChange = useCallback(
        (bucket: Bucket, checkedState: CheckboxChecked) => {
            const isChecked = checkedState === true;
            const newSelection = isChecked
                ? [...selectionState, bucket]
                : selectionState.filter((b) => b.key !== bucket.key);
            setSelectionState(newSelection);
        },
        [selectionState, setSelectionState],
    );

    const displayName = useMemo(() => useI18n(`field.${aggregation.name}`), [aggregation]);

    return (
        <div className="flex flex-col">
            <h4 className="font-semibold">{displayName}</h4>
            <div className="flex flex-col gap-2.5 px-2.5 py-2">
                {visibleBuckets.map((bucket) => {
                    const label = `${bucket.displayName ?? bucket.key} (${bucket.docCount})`;
                    const key = buildKey(aggregation.name, bucket.key);
                    return (
                        <Checkbox
                            id={key}
                            key={key}
                            checked={isSelected(bucket)}
                            defaultChecked={false}
                            label={label}
                            onCheckedChange={(checked: CheckboxChecked) => handleSelectionChange(bucket, checked)}
                        />
                    );
                })}
            </div>
            {hasHiddenBuckets && (
                <div className="flex justify-end">
                    <Button
                        size="sm"
                        variant={'outline'}
                        label={showAllState ? showLessLabel : showMoreLabel}
                        onClick={handleShowMoreLessClick}
                    />
                </div>
            )}
        </div>
    );
};

StaticBucketAggregation.displayName = 'StaticBucketAggregation';
