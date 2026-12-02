import type { ApplicationKey } from '@enonic/lib-admin-ui/application/ApplicationKey';
import { type ReactElement, type ReactNode, createContext, useContext, useMemo } from 'react';

type FormRenderContextValue = {
    enabled: boolean;
    applicationKey?: ApplicationKey;
    savedRevision?: number;
};

const FormRenderContext = createContext<FormRenderContextValue | undefined>(undefined);

type FormRenderProviderProps = {
    enabled: boolean;
    applicationKey?: ApplicationKey;
    savedRevision?: number;
    children: ReactNode;
};

export const FormRenderProvider = ({
    enabled,
    applicationKey,
    savedRevision,
    children,
}: FormRenderProviderProps): ReactElement => {
    const value = useMemo(() => ({ enabled, applicationKey, savedRevision }), [enabled, applicationKey, savedRevision]);

    return <FormRenderContext.Provider value={value}>{children}</FormRenderContext.Provider>;
};

FormRenderProvider.displayName = 'FormRenderProvider';

export const useFormRender = (): FormRenderContextValue => {
    const context = useContext(FormRenderContext);

    if (context === undefined) {
        throw new Error('useFormRender must be used within a FormRenderProvider');
    }

    return context;
};
