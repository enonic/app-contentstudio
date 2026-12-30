import { type Application } from '../../../../../entities/application';
import { PropertyTree, Value, ValueTypes } from '@enonic/input-types/data';
import { Form, Input, Occurrences } from '@enonic/input-types/schema';
import { registerBuiltInTypes, type SelfManagedComponentProps } from '@enonic/input-types';
import { cleanup, fireEvent, render, screen } from '@testing-library/preact';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { SiteConfiguratorConfig } from './SiteConfiguratorConfig';

vi.unmock('@enonic/ui');

vi.mock('../../../../../shared/lib/cms/security/auth', () => ({
    isContentAdmin: () => true,
}));

vi.mock('../../../../../shared/lib/hooks/useI18n', () => ({
    useI18n: (key: string) => key,
}));

// Configuration editing stays closed in these selector tests.
vi.mock('../../../../../shared/ui/dialogs/ConfirmationDialog', () => ({
    ConfirmationDialog: { Content: () => null, DefaultHeader: () => null, Footer: () => null },
}));

vi.mock('../../../selectors/ApplicationSelector', () => ({
    ApplicationSelector: ({
        onSelectionChange,
        ...props
    }: {
        onSelectionChange?: (selection: string[]) => void;
        'aria-required'?: boolean;
    }) => (
        <button
            type="button"
            data-testid="select-app"
            aria-required={props['aria-required']}
            onClick={() => onSelectionChange?.(['app:test'])}
        >
            select
        </button>
    ),
}));

vi.mock('../../../../../entities/application/applications.store', async () => {
    const { map } = await import('nanostores');
    return {
        $applications: map({ applications: [], loading: false, loaded: false }),
        loadApplications: vi.fn(),
        reloadApplications: vi.fn(),
    };
});

vi.mock('../../../../../pages/wizard/model/wizardContent.store', () => ({
    requestMixinSeed: vi.fn(),
}));

vi.mock('../../FormScopeContext', () => ({
    useFormScope: () => ({ project: undefined, content: undefined }),
    useFormScopeRequirement: () => ({ enabled: true, missing: [] }),
}));

import { $applications } from '../../../../../entities/application/applications.store';
import { SiteConfiguratorInput } from './SiteConfiguratorInput';

function checkboxForm(): Form {
    return new Form([
        Input.fromJson({
            formItemType: 'Input',
            name: 'agree',
            inputType: 'Checkbox',
            label: 'agree',
            occurrences: { minimum: 1, maximum: 1 },
            config: { default: [{ value: 'checked' }] },
            helpText: '',
        } as Parameters<typeof Input.fromJson>[0]),
    ]);
}

function createApp(key: string, form: Form): Application {
    return { key, form, displayName: key, state: 'started', description: '' };
}

function renderInput(onAdd: (value?: Value) => void): void {
    const input = Input.create().setName('applications').setLabel('Applications').build();
    const props: SelfManagedComponentProps<SiteConfiguratorConfig> = {
        input,
        occurrences: input.getOccurrences(),
        occurrenceIds: [],
        config: {},
        values: [],
        onAdd,
        onRemove: vi.fn(),
        onMove: vi.fn(),
        onChange: vi.fn(),
        enabled: true,
        errors: [],
    };

    render(<SiteConfiguratorInput {...props} />);
}

describe('SiteConfiguratorInput', () => {
    beforeAll(() => {
        registerBuiltInTypes();
    });

    afterEach(() => {
        cleanup();
        $applications.set({ applications: [], loading: false, loaded: false });
        vi.restoreAllMocks();
    });

    it('requires another application only while the minimum is missing', () => {
        const input = Input.create()
            .setName('applications')
            .setLabel('Applications')
            .setOccurrences(Occurrences.minmax(2, 0))
            .build();
        const props: SelfManagedComponentProps<SiteConfiguratorConfig> = {
            input,
            occurrences: input.getOccurrences(),
            occurrenceIds: [],
            config: {},
            values: [],
            onAdd: vi.fn(),
            onRemove: vi.fn(),
            onMove: vi.fn(),
            onChange: vi.fn(),
            enabled: true,
            errors: [],
        };
        const appValue = (key: string): Value => {
            const root = new PropertyTree().getRoot();
            root.setStringByPath('applicationKey', key);
            return new Value(root, ValueTypes.DATA);
        };
        const first = appValue('app:first');
        const second = appValue('app:second');
        const { rerender } = render(<SiteConfiguratorInput {...props} />);
        const draft = screen.getByTestId('select-app');
        expect(draft.getAttribute('aria-required')).toBe('true');

        rerender(<SiteConfiguratorInput {...props} values={[first]} />);
        expect(draft.getAttribute('aria-required')).toBe('true');

        rerender(<SiteConfiguratorInput {...props} values={[first, second]} />);
        expect(draft.hasAttribute('aria-required')).toBe(false);

        rerender(<SiteConfiguratorInput {...props} values={[first]} />);
        expect(draft.getAttribute('aria-required')).toBe('true');
    });

    it('seeds the application form defaults into the config when an app is selected', () => {
        $applications.set({ applications: [createApp('app:test', checkboxForm())], loading: false, loaded: true });

        const onAdd = vi.fn();
        renderInput(onAdd);

        fireEvent.click(screen.getByTestId('select-app'));

        expect(onAdd).toHaveBeenCalledTimes(1);

        const value = onAdd.mock.calls[0][0] as Value;
        const config = value.getPropertySet()?.getPropertySet('config');
        expect(config?.getPropertyArray('agree')?.get(0)?.getValue().getBoolean()).toBe(true);
    });
});
