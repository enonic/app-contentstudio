import { useCallback, useLayoutEffect, useRef, type ReactElement } from 'react';
import { getIsElementVisible } from '../lib/dom/getIsElementVisible';
import { useI18n } from '../lib/hooks/useI18n';

export type SkipToContentProps = {
    targetId: string;
    primaryTargetSelector?: string;
    onBeforeFocus?: () => void;
};

function focusMain(target: HTMLElement): void {
    const temporaryTabIndex = !target.hasAttribute('tabindex');
    const restore = (): void => {
        target.removeEventListener('blur', restore);
        target.removeAttribute('tabindex');
    };

    if (temporaryTabIndex) {
        target.setAttribute('tabindex', '-1');
        target.addEventListener('blur', restore, { once: true });
    }

    target.focus({ preventScroll: true });
    if (temporaryTabIndex && target.ownerDocument.activeElement !== target) restore();
}

export const SkipToContent = ({ targetId, primaryTargetSelector, onBeforeFocus }: SkipToContentProps): ReactElement => {
    const label = useI18n('wcag.skipToContent');
    const observerRef = useRef<MutationObserver | null>(null);

    const cancelPendingFocus = useCallback(() => {
        observerRef.current?.disconnect();
        observerRef.current = null;
    }, []);

    useLayoutEffect(() => cancelPendingFocus, [targetId, primaryTargetSelector, cancelPendingFocus]);

    return (
        <a
            data-component="SkipToContent"
            href={`#${targetId}`}
            className="sr-only focus:not-sr-only focus:fixed focus:inset-x-0 focus:top-0 focus:z-[2006] focus:bg-surface-neutral focus:px-4 focus:py-3 focus:text-center focus:text-main focus:ring-2 focus:ring-inset focus:ring-ring"
            onBlur={cancelPendingFocus}
            onClick={(event) => {
                // Fragment navigation would overwrite the application's hash route.
                event.preventDefault();
                cancelPendingFocus();
                // Activation does not always focus the link; later blur must cancel any pending request.
                event.currentTarget.focus({ preventScroll: true });
                onBeforeFocus?.();

                const focusTarget = (): void => {
                    const target = document.getElementById(targetId);
                    if (target == null || target.closest('[hidden], [inert], [aria-hidden="true"]') != null) return;

                    const primaryTarget = primaryTargetSelector
                        ? Array.from(target.querySelectorAll<HTMLElement>(primaryTargetSelector)).find(
                              (element) =>
                                  !element.closest(
                                      '[hidden], [inert], [aria-hidden="true"], [data-primary-content-hidden="true"]',
                                  ) &&
                                  !element.matches(':disabled, [aria-disabled="true"]') &&
                                  getIsElementVisible(element),
                          )
                        : undefined;

                    cancelPendingFocus();
                    primaryTarget?.focus({ preventScroll: true });
                    if (primaryTarget == null || document.activeElement !== primaryTarget) {
                        focusMain(target);
                    }
                };

                // The wizard may still be mounting, or the sidebar's inert state may not have committed yet.
                observerRef.current = new MutationObserver(focusTarget);
                observerRef.current.observe(document.body, {
                    childList: true,
                    subtree: true,
                    attributes: true,
                    attributeFilter: ['hidden', 'inert', 'aria-hidden'],
                });
                focusTarget();
            }}
        >
            {label}
        </a>
    );
};

SkipToContent.displayName = 'SkipToContent';
