import type { MutableRefObject } from 'react';

/** Removes Preact's lang="" for an unset language so the element inherits its parent's language. */
export function getLanguageAttributes<T extends HTMLElement>(
    language: string | undefined,
    elementRef?: MutableRefObject<T | null>,
): { lang: string | undefined; ref: (element: T | null) => void } {
    return {
        lang: language,
        ref: (element) => {
            if (elementRef) {
                elementRef.current = element;
            }
            if (!language) {
                element?.removeAttribute('lang');
            }
        },
    };
}
