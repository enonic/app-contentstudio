import type { PropertyArray } from '@enonic/lib-admin-ui/data/PropertyArray';
import type { PropertySet } from '@enonic/lib-admin-ui/data/PropertySet';
import { PropertyTree } from '@enonic/lib-admin-ui/data/PropertyTree';
import { ValueTypes } from '@enonic/lib-admin-ui/data/ValueTypes';
import { ValidationVisibilityProvider, type ValidationVisibility } from '@enonic/lib-admin-ui/form2';
import { act, renderHook } from '@testing-library/preact';
import { createElement, type ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import { FormRenderProvider } from '../../FormRenderContext';
import { useSetChildShowErrors } from './useSetChildShowErrors';

type WrapperProps = { children?: ReactNode };

function getOccurrences(array: PropertyArray): PropertySet[] {
    return array.getProperties().map((property) => property.getPropertySet());
}

function setup(visibility: ValidationVisibility) {
    const root = new PropertyTree().getRoot();
    root.addPropertySet('item');
    const array = root.getPropertyArray('item');
    let savedRevision = 0;

    const view = renderHook(() => useSetChildShowErrors(array, getOccurrences(array)), {
        wrapper: ({ children }: WrapperProps) =>
            createElement(
                ValidationVisibilityProvider,
                { visibility },
                createElement(FormRenderProvider, { enabled: true, savedRevision, children }),
            ),
    });

    const addOccurrence = (): PropertySet => {
        let added: PropertySet;
        act(() => {
            added = root.addPropertySet('item');
        });
        view.rerender();
        return added;
    };

    const edit = (occurrence: PropertySet): void => {
        act(() => {
            occurrence.addProperty('name', ValueTypes.STRING.newValue('a'));
            occurrence.getProperty('name').setValue(ValueTypes.STRING.newValue('b'));
        });
        view.rerender();
    };

    const save = (): void => {
        savedRevision += 1;
        view.rerender();
    };

    return { view, addOccurrence, edit, save };
}

describe('useSetChildShowErrors', () => {
    it('shows a fresh occurrence with the interactive visibility before it is edited', () => {
        const { view, addOccurrence } = setup('all');

        addOccurrence();

        expect(view.result.current.childValidationVisibility.get(0)).toBe('all');
        expect(view.result.current.childValidationVisibility.get(1)).toBe('interactive');
        expect(view.result.current.childShowErrors.get(1)).toBe(false);
    });

    it('keeps an edited fresh occurrence at interactive without the header error', () => {
        const { view, addOccurrence, edit } = setup('all');

        edit(addOccurrence());

        expect(view.result.current.childValidationVisibility.get(1)).toBe('interactive');
        expect(view.result.current.childShowErrors.get(1)).toBe(false);
    });

    it('makes fresh occurrences follow the form after a save', () => {
        const { view, addOccurrence, edit, save } = setup('all');

        edit(addOccurrence());
        save();

        expect(view.result.current.childValidationVisibility.get(1)).toBe('all');
        expect(view.result.current.childShowErrors.get(1)).toBe(true);

        addOccurrence();

        expect(view.result.current.childValidationVisibility.get(2)).toBe('interactive');
    });
});
