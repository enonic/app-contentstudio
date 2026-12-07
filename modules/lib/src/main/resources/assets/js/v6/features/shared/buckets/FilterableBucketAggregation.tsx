import { type Bucket } from './Bucket';
import { type BucketAggregation } from './BucketAggregation';
import { Checkbox, cn, Combobox, Listbox, useControlledState } from '@enonic/ui';
import { type ReactElement, useCallback, useMemo, useState } from 'react';
import { useI18n } from '../../../shared/lib/hooks/useI18n';
import { buildKey } from '../../../shared/lib/format/keys';

export type FilterableBucketAggregationProps = {
    aggregation: BucketAggregation;
    selection?: Bucket[];
    onSelectionChange?: (selection: Bucket[]) => void;
    idsToKeepOnTop?: string[];
};

export const FilterableBucketAggregation = ({
    aggregation,
    selection,
    onSelectionChange,
    idsToKeepOnTop,
}: FilterableBucketAggregationProps): ReactElement => {
    const [inputValue, setInputValue] = useState('');
    const searchPlaceholder = useI18n('field.option.placeholder');

    const [selectionState, setSelectionState] = useControlledState(selection, [], onSelectionChange);
    const isSelected = (bucket: Bucket) => selectionState.some((b) => b.key === bucket.key);

    const toLabel = useCallback((bucket: Bucket) => {
        return `${bucket.displayName ?? bucket.key} (${bucket.docCount})`;
    }, []);

    const buckets = useMemo(() => aggregation.buckets.filter((b) => b.docCount > 0), [aggregation]);

    const filteredBuckets = useMemo(() => {
        const val: string = inputValue.toLowerCase();
        return buckets.filter(
            (bucket) =>
                bucket.key.toLowerCase().indexOf(val) >= 0 || bucket.displayName?.toLowerCase().indexOf(val) >= 0,
        );
    }, [buckets, inputValue]);

    const listboxSelection = useMemo(() => selectionState.map((b) => buildKey(b.key)), [selectionState]);

    const onListboxSelectionChange = useCallback(
        (selectedKeys: string[]) => {
            const selectedBuckets = buckets.filter((b) => selectedKeys.includes(buildKey(b.key)));
            setSelectionState(selectedBuckets);
        },
        [buckets, setSelectionState],
    );

    const bucketsToShowOnTop = useMemo(() => {
        if (!idsToKeepOnTop || idsToKeepOnTop.length === 0) {
            return [];
        }
        return buckets.filter((b) => idsToKeepOnTop.includes(b.key));
    }, [buckets, idsToKeepOnTop]);

    const topBuckets = useMemo(() => {
        const result = new Map<string, Bucket>();
        bucketsToShowOnTop.forEach((b) => result.set(b.key, b));
        selectionState.forEach((b) => {
            if (!result.has(b.key)) {
                result.set(b.key, b);
            }
        });

        return Array.from(result.values());
    }, [bucketsToShowOnTop, selectionState]);

    const toggleTopBucket = useCallback(
        (bucket: Bucket) => {
            const isBucketSelected = isSelected(bucket);
            let newSelection: Bucket[];
            if (isBucketSelected) {
                newSelection = selectionState.filter((b) => b.key !== bucket.key);
            } else {
                newSelection = [...selectionState, bucket];
            }
            setSelectionState(newSelection);
        },
        [selectionState, setSelectionState],
    );

    const displayName = useMemo(() => useI18n(`field.${aggregation.name}`), [aggregation]);

    return (
        <div className="relative flex flex-col">
            <div className="font-semibold">{displayName}</div>
            <div className="flex flex-col gap-2.5 px-2.5 py-2">
                {topBuckets.map((bucket) => {
                    const key = buildKey(aggregation.name, bucket.key, 'top');

                    return (
                        <Checkbox
                            id={key}
                            key={key}
                            checked={isSelected(bucket)}
                            onClick={() => toggleTopBucket(bucket)}
                            label={toLabel(bucket)}
                        />
                    );
                })}
            </div>
            <Combobox.Root
                value={inputValue}
                onChange={setInputValue}
                selectionMode="multiple"
                onSelectionChange={onListboxSelectionChange}
                selection={listboxSelection}
            >
                <Combobox.Content>
                    <Combobox.Control>
                        <Combobox.Search>
                            <Combobox.SearchIcon />
                            <Combobox.Input placeholder={searchPlaceholder} />
                            <Combobox.Toggle />
                        </Combobox.Search>
                    </Combobox.Control>

                    <Combobox.Popup>
                        <Listbox.Content>
                            {filteredBuckets.map((bucket) => {
                                const key = buildKey(aggregation.name, bucket.key, 'list-item');
                                const isBucketSelected = isSelected(bucket);

                                return (
                                    <Listbox.Item
                                        key={key}
                                        value={buildKey(bucket.key)}
                                        className={cn('h-9', isBucketSelected && 'group')}
                                        data-tone={isBucketSelected ? 'inverse' : ''}
                                    >
                                        <Checkbox
                                            id={`${key}-checkbox`}
                                            checked={isBucketSelected}
                                            onClick={(e) => {
                                                // listbox will handle selection
                                                e.preventDefault();
                                            }}
                                            label={toLabel(bucket)}
                                            tabIndex={-1}
                                        />
                                    </Listbox.Item>
                                );
                            })}
                        </Listbox.Content>
                    </Combobox.Popup>
                </Combobox.Content>
            </Combobox.Root>
        </div>
    );
};

FilterableBucketAggregation.displayName = 'FilterableBucketAggregation';
