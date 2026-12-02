import { PropertyPath, PropertyPathElement } from '@enonic/lib-admin-ui/data/PropertyPath';
import type { PropertySet } from '@enonic/lib-admin-ui/data/PropertySet';
import type { FormItemSet } from '@enonic/lib-admin-ui/form/set/itemset/FormItemSet';
import {
    usePropertySetArray,
    useServerErrors,
    useSetOccurrenceManager,
    useValidationVisibility,
    ValidationVisibilityProvider,
} from '@enonic/lib-admin-ui/form2';
import { SortableList } from '@enonic/lib-admin-ui/form2/components/sortable-list';
import { type ReactElement, useCallback, useMemo, useRef } from 'react';
import { FormItemRenderer } from '../../FormItemRenderer';
import { useFormRender } from '../../FormRenderContext';
import {
    SetHeader,
    usePropertySetKeys,
    useScrollPanelToOccurrence,
    useSetExpanded,
    useSetPropertyArray,
} from '../set-occurrence';
import { ItemSetOccurrenceView } from './ItemSetOccurrenceView';
import { useItemSetChildErrors, useOccurrenceError, useSetChildShowErrors, useSetServerErrors } from '../set-errors';
import { useI18n } from '../../../../../shared/lib/hooks/useI18n';
import { Button } from '@enonic/ui';
import { Plus } from 'lucide-react';

type ItemSetViewProps = {
    itemSet: FormItemSet;
    propertySet: PropertySet;
};

const ITEM_SET_VIEW_NAME = 'ItemSetView';

export const ItemSetView = ({ itemSet, propertySet }: ItemSetViewProps): ReactElement => {
    const name = itemSet.getName();
    const label = itemSet.getLabel();
    const helpText = itemSet.getHelpText();
    const occurrences = itemSet.getOccurrences();
    const formItems = useMemo(() => itemSet.getFormItems(), [itemSet]);
    const { enabled } = useFormRender();
    const validationVisibility = useValidationVisibility();
    const propertyArray = useSetPropertyArray(name, propertySet, occurrences);
    const { propertySets } = usePropertySetArray(propertyArray);
    const propertySetKeys = usePropertySetKeys(propertySets);
    const { state, remove, move } = useSetOccurrenceManager(occurrences, propertySets);
    const serverErrors = useServerErrors();
    const { setOccurrenceRef, scheduleScrollTo } = useScrollPanelToOccurrence(propertySets);

    // Structural occurrence changes (add/remove/move) shift set positions, so the
    // positional server errors under this set no longer align — drop them all
    // (re-validated on the next save). Plain edits clear per-occurrence elsewhere.
    const clearSetServerErrors = useCallback(() => {
        const path = PropertyPath.fromParent(
            propertySet.getPropertyPath(),
            new PropertyPathElement(name, 0),
        ).toString();
        serverErrors?.clearField(path.startsWith('.') ? path.slice(1) : path);
    }, [serverErrors, propertySet, name]);
    const lastAddedIndexRef = useRef<number | null>(null);
    const { expanded, isAllExpanded, handleExpandAll, handleCollapseAll, handleDragStart, handleToggleSingle } =
        useSetExpanded(propertyArray, state.count);

    const addLabel = useI18n('action.add');
    const dragLabel = useI18n('field.occurrence.action.reorder');

    const showOccurrenceError = validationVisibility !== 'none';
    const occurrenceError = useOccurrenceError(occurrences, state);
    const { childShowErrors, childValidationVisibility } = useSetChildShowErrors(propertyArray, propertySets);
    const childErrors = useItemSetChildErrors(formItems, propertySets);
    const childServerErrors = useSetServerErrors(propertySets);

    const handleAdd = useCallback(() => {
        if (!state.canAdd) return;

        const index = propertyArray.getSize();
        lastAddedIndexRef.current = index;
        propertyArray.addSet();
        scheduleScrollTo(index);
        clearSetServerErrors();
    }, [state.canAdd, propertyArray, scheduleScrollTo, clearSetServerErrors]);
    const handleAddAbove = useCallback(
        (index: number) => {
            if (!state.canAdd) return;

            lastAddedIndexRef.current = index;
            propertyArray.addSet();
            propertyArray.move(propertyArray.getSize() - 1, index);
            scheduleScrollTo(index);
            clearSetServerErrors();
        },
        [state.canAdd, propertyArray, scheduleScrollTo, clearSetServerErrors],
    );
    const handleAddBelow = useCallback(
        (index: number) => {
            if (!state.canAdd) return;

            lastAddedIndexRef.current = index + 1;
            propertyArray.addSet();
            propertyArray.move(propertyArray.getSize() - 1, index + 1);
            scheduleScrollTo(index + 1);
            clearSetServerErrors();
        },
        [state.canAdd, propertyArray, scheduleScrollTo, clearSetServerErrors],
    );
    const handleRemove = useCallback(
        (index: number) => {
            if (!state.canRemove) return;

            if (remove(index)) {
                propertyArray.remove(index);
                clearSetServerErrors();
            }
        },
        [state.canRemove, remove, propertyArray, clearSetServerErrors],
    );
    const handleMove = useCallback(
        (fromIndex: number, toIndex: number) => {
            if (move(fromIndex, toIndex)) {
                propertyArray.move(fromIndex, toIndex);
                clearSetServerErrors();
            }
        },
        [move, propertyArray, clearSetServerErrors],
    );

    return (
        <div className="flex flex-col gap-3" data-component={ITEM_SET_VIEW_NAME}>
            <SetHeader
                label={label}
                description={helpText}
                isAllExpanded={isAllExpanded}
                showToggle={state.count > 1}
                onExpandAll={handleExpandAll}
                onCollapseAll={handleCollapseAll}
                occurrences={occurrences}
                occurrenceError={showOccurrenceError ? occurrenceError : undefined}
            />
            {state.count > 0 && (
                <SortableList
                    items={propertySets}
                    keyExtractor={(_: PropertySet, i: number) => propertySetKeys[i]}
                    onMove={handleMove}
                    enabled={enabled && state.count > 1}
                    dragLabel={dragLabel}
                    className="flex flex-col gap-2.5"
                    onDragStart={handleDragStart}
                    controlGrip
                    renderItem={({ item, index }, grip) => (
                        <ValidationVisibilityProvider visibility={childValidationVisibility.get(index)}>
                            <ItemSetOccurrenceView
                                ref={(node) => setOccurrenceRef(index, node)}
                                index={index}
                                grip={grip}
                                propertySet={item}
                                formItems={formItems}
                                fallbackLabel={label}
                                expanded={expanded.get(index)}
                                isNew={index === lastAddedIndexRef.current}
                                canAdd={enabled && state.canAdd}
                                canRemove={enabled && state.canRemove}
                                onAddAbove={handleAddAbove}
                                onAddBelow={handleAddBelow}
                                onRemove={handleRemove}
                                onToggle={handleToggleSingle}
                                occurrences={occurrences}
                                keepMounted={childValidationVisibility.get(index) === 'interactive'}
                                hasErrors={
                                    (childShowErrors.get(index) && childErrors.get(index)) ||
                                    childServerErrors.get(index) === true
                                }
                            >
                                {formItems.map((formItem) => (
                                    <FormItemRenderer key={formItem.getName()} formItem={formItem} propertySet={item} />
                                ))}
                            </ItemSetOccurrenceView>
                        </ValidationVisibilityProvider>
                    )}
                />
            )}
            {enabled && state.canAdd && (
                <div className="flex justify-end">
                    <Button variant="outline" label={addLabel} endIcon={Plus} onClick={handleAdd} />
                </div>
            )}
        </div>
    );
};

ItemSetView.displayName = 'ItemSetView';
