import { atom, computed, map } from 'nanostores';
import { type ContentFilterDependency } from './ContentFilterDependency';
import { type BucketAggregation } from '../../shared/buckets/BucketAggregation';
import { type BucketSelection } from '../../shared/buckets/BucketSelection';

export { $isContentFilterOpen, setContentFilterOpen } from '../../../shared/app-state/browsePanels.store';

type ContentFilterStore = {
    value: string;
    selection: BucketSelection[];
};

export const $contentFilterState = map<ContentFilterStore>({
    value: '',
    selection: [],
});

export const $isContentFilterDirty = computed(
    $contentFilterState,
    ({ value, selection }) => value.trim().length > 0 || selection.length > 0,
);

export const $contentFilterDependency = atom<ContentFilterDependency | undefined>(undefined);

export function setContentFilterDependency(dependency: ContentFilterDependency | undefined): void {
    $contentFilterDependency.set(dependency);
}

export const $contentFilterHits = atom(0);

export function setContentFilterHits(hits: number): void {
    $contentFilterHits.set(hits);
}

export const $contentFilterAggregations = atom<BucketAggregation[]>([]);

export function setContentFilterAggregations(aggregations: BucketAggregation[]): void {
    $contentFilterAggregations.set(aggregations);
}

export const $isDependencySearchPending = atom(false);

export function setDependencySearchPending(pending: boolean): void {
    $isDependencySearchPending.set(pending);
}

export function setContentFilterValue(value: string): void {
    $contentFilterState.setKey('value', value);
}

export function setContentFilterSelection(selection: BucketSelection[]): void {
    $contentFilterState.setKey('selection', selection);
}

export function resetContentFilter(): void {
    $contentFilterState.set({
        value: '',
        selection: [],
    });
}
