import type { Extension } from '@enonic/lib-admin-ui/extension/Extension';
import { cn, IconButton, Toggle, Toolbar, Tooltip, useToolbar } from '@enonic/ui';
import { useStore } from '@nanostores/preact';
import { ArrowLeftRight, type LucideIcon, Pen, Settings, X } from 'lucide-react';
import {
    type KeyboardEvent,
    type ReactElement,
    useCallback,
    useEffect,
    useLayoutEffect,
    useRef,
    useState,
} from 'react';
import { setProjectSelectionDialogOpen } from '../../shared/dialogs/dialogs.store';
import { useBreakpoints } from '../../shared/lib/hooks/useBreakpoints';
import { useI18n } from '../../shared/lib/hooks/useI18n';
import { DefaultProjectIcon } from '../../shared/ui/icons/DefaultProjectIcon';
import { ProjectIcon } from '../../shared/ui/icons/ProjectIcon';
import { WidgetButton } from '../../shared/ui/WidgetButton';
import { $activeProject, $activeProjectName, $hasMultipleProjects, $noProjectMode } from '../../entities/project';
import { $config } from '../../shared/config';
import { BROWSE_SIDEBAR_ID, BROWSE_SIDEBAR_TOGGLE_ID } from './browseSidebar.constants';
import { $isBrowseSidebarOpen, setBrowseSidebarOpen } from './model/browseSidebar.store';
import {
    $sidebarWidgets,
    getSettingsWidget,
    getWidgetKey,
    isContentBrowseWidget,
    isSettingsWidget,
    setActiveWidget,
} from '../../widgets/context-panel/model/sidebarWidgets.store';

const WIDGET_FOCUS_CLASS_NAME = cn(
    'max-sm:focus-visible:ring-0 max-sm:focus-visible:ring-offset-0',
    'max-sm:focus-visible:[&_[data-slot=widget-label]]:underline',
);

function getWidgetIcon(widget: Readonly<Extension>): LucideIcon | undefined {
    if (isContentBrowseWidget(widget)) {
        return Pen;
    }
    if (isSettingsWidget(widget)) {
        return Settings;
    }
    return undefined;
}

function stripVersionSuffix(version: string): string {
    return version.match(/^\d+\.\d+\.\d+/)?.[0] ?? version;
}

const BrowseSidebarContent = (): ReactElement => {
    const { active, setActive, getItemElement } = useToolbar();
    const isOpen = useStore($isBrowseSidebarOpen);
    const activeProjectName = useStore($activeProjectName);
    const hasMultipleProjects = useStore($hasMultipleProjects);
    const projectAriaLabel = useI18n('wcag.appbar.project.label');
    const { sm } = useBreakpoints();
    const activeProject = useStore($activeProject);
    const noProjectMode = useStore($noProjectMode);
    const { widgets, activeWidgetId } = useStore($sidebarWidgets);
    const applicationName = useI18n('admin.tool.displayName');
    const { appVersion } = useStore($config, { keys: ['appVersion'] });
    const version = `v${stripVersionSuffix(appVersion)}`;
    const mainWidgets = noProjectMode ? [] : widgets.slice(0, -1);
    const footerWidget = noProjectMode ? getSettingsWidget(widgets) : widgets.at(-1);
    const isFooterWidgetActive = !!footerWidget && getWidgetKey(footerWidget) === activeWidgetId;
    const sidebarLabel = useI18n('wcag.sidebar.label');
    const isMobileSidebarClosed = !sm && !isOpen;
    const activeProjectIcon = activeProject?.getIcon();
    const closeSidebarLabel = useI18n('tooltip.sidebar.close');
    const projectSwitcherAvailable = !noProjectMode && hasMultipleProjects;
    const toolbarRef = useRef<HTMLDivElement>(null);
    const mobileControlsRef = useRef<HTMLDivElement>(null);
    const closeButtonRef = useRef<HTMLButtonElement>(null);
    const projectSwitcherButtonRef = useRef<HTMLButtonElement>(null);
    const versionRef = useRef<HTMLParagraphElement>(null);
    const focusedMobileControlRef = useRef<'close' | 'switcher' | undefined>(undefined);
    const preferredMobileControlRef = useRef<'close' | 'switcher'>('close');
    const [restoreOpenerFocus, setRestoreOpenerFocus] = useState(false);
    const [mobileTransitionsReady, setMobileTransitionsReady] = useState(false);
    const activeItem = active ? getItemElement(active) : undefined;
    const activeControl = activeItem?.dataset.sidebarControl;
    const activeItemUnavailable =
        (activeControl != null && (sm || (activeControl === 'switcher' && !projectSwitcherAvailable))) ||
        (activeItem?.dataset.sidebarVersion != null && !sm);

    const getFirstWidgetButton = useCallback(
        (): HTMLButtonElement | null => toolbarRef.current?.querySelector('[data-sidebar-widget]') ?? null,
        [],
    );

    const handlePhoneNavigation = (event: KeyboardEvent<HTMLDivElement>): void => {
        const target = event.target;
        if (sm || !(target instanceof HTMLElement) || !toolbarRef.current?.contains(target)) return;

        const item = target.closest<HTMLElement>('[data-sidebar-control], [data-sidebar-widget]');
        const control = item?.dataset.sidebarControl;
        let destination: HTMLElement | null = null;

        if (control != null) {
            switch (event.key) {
                case 'ArrowLeft':
                    preferredMobileControlRef.current = 'close';
                    destination = closeButtonRef.current;
                    break;
                case 'ArrowRight':
                    if (projectSwitcherAvailable) {
                        preferredMobileControlRef.current = 'switcher';
                        destination = projectSwitcherButtonRef.current;
                    }
                    break;
                case 'ArrowDown':
                    destination = getFirstWidgetButton();
                    break;
                case 'ArrowUp':
                    break;
                default:
                    return;
            }
        } else if (event.key === 'ArrowUp' && item != null && item === getFirstWidgetButton()) {
            destination =
                preferredMobileControlRef.current === 'switcher' && projectSwitcherAvailable
                    ? projectSwitcherButtonRef.current
                    : closeButtonRef.current;
        } else {
            return;
        }

        // The phone header is one visual row in the otherwise vertical toolbar.
        event.preventDefault();
        event.stopPropagation();
        destination?.focus();
    };

    useLayoutEffect(() => {
        let layoutFrame: number | undefined;
        let enableFrame: number | undefined;
        const cancelFrames = (): void => {
            if (layoutFrame != null) cancelAnimationFrame(layoutFrame);
            if (enableFrame != null) cancelAnimationFrame(enableFrame);
        };
        const settleLayout = (): void => {
            cancelFrames();
            setMobileTransitionsReady(false);
            if (sm) return;

            // Commit the phone position before allowing user-triggered slide transitions.
            layoutFrame = requestAnimationFrame(() => {
                enableFrame = requestAnimationFrame(() => setMobileTransitionsReady(true));
            });
        };

        settleLayout();
        window.addEventListener('resize', settleLayout);
        return () => {
            window.removeEventListener('resize', settleLayout);
            cancelFrames();
        };
    }, [sm]);

    useLayoutEffect(() => {
        if (activeItemUnavailable) {
            // Reset the roving tab stop without asking Toolbar to move focus out of a dialog.
            setActive(undefined);
        }
        if (!projectSwitcherAvailable) preferredMobileControlRef.current = 'close';

        const focusedControl = focusedMobileControlRef.current;
        if (focusedControl == null) return;

        const currentFocus = document.activeElement;
        if (currentFocus !== document.body && !mobileControlsRef.current?.contains(currentFocus)) return;

        if (sm) {
            const entry = getFirstWidgetButton() ?? versionRef.current;
            if (entry) {
                focusedMobileControlRef.current = undefined;
                entry.focus();
            }
        } else if (isOpen && !projectSwitcherAvailable && focusedControl === 'switcher') {
            closeButtonRef.current?.focus();
        }
    }, [activeItemUnavailable, getFirstWidgetButton, isOpen, projectSwitcherAvailable, setActive, sm]);

    const closeSidebar = useCallback((): void => {
        setRestoreOpenerFocus(!sm && isOpen);
        setBrowseSidebarOpen(false);
    }, [isOpen, sm]);

    useLayoutEffect(() => {
        // A reopened sidebar must not retain a pending focus return from the previous dismissal.
        if (isOpen) {
            setRestoreOpenerFocus(false);
        }
    }, [isOpen]);

    useEffect(() => {
        if (!sm && isOpen) {
            closeButtonRef.current?.focus();
        }
    }, [isOpen, sm]);

    useEffect(() => {
        if (isOpen || !restoreOpenerFocus) {
            return;
        }
        // The app bar must remove the opener's invisible state before it can receive focus.
        const frame = requestAnimationFrame(() => {
            if (!sm) {
                document.getElementById(BROWSE_SIDEBAR_TOGGLE_ID)?.focus();
            }
            setRestoreOpenerFocus(false);
        });
        return () => cancelAnimationFrame(frame);
    }, [isOpen, restoreOpenerFocus, sm]);

    useEffect(() => {
        if (!isOpen) {
            return;
        }

        const closeOnEscape = (event: KeyboardEvent): void => {
            if (event.key === 'Escape') {
                closeSidebar();
            }
        };

        window.addEventListener('keydown', closeOnEscape);
        return () => window.removeEventListener('keydown', closeOnEscape);
    }, [closeSidebar, isOpen]);

    useLayoutEffect(() => {
        if (sm && isOpen) {
            setBrowseSidebarOpen(false);
        }
    }, [isOpen, sm]);

    return (
        <>
            {isOpen && !sm && (
                <div
                    className="fixed inset-0 z-10 bg-overlay backdrop-blur-xs"
                    aria-hidden="true"
                    onPointerDown={closeSidebar}
                />
            )}
            <nav
                id={BROWSE_SIDEBAR_ID}
                className={cn(
                    'bg-surface-neutral absolute z-20 flex h-dvh w-[clamp(220px,100%_-_100px,340px)] flex-col items-start border-r border-t-0 border-bdr-soft max-sm:duration-250 max-sm:ease-out motion-reduce:transition-none',
                    'sm:z-auto sm:w-15 sm:translate-x-0 sm:items-center sm:gap-10 sm:px-1.75 sm:py-2.5 sm:pointer-events-auto',
                    !sm && mobileTransitionsReady ? 'max-sm:motion-safe:transition-transform' : 'transition-none',
                    isOpen ? 'translate-x-0' : '-translate-x-full pointer-events-none',
                )}
                aria-label={sidebarLabel}
                aria-hidden={isMobileSidebarClosed || undefined}
                inert={isMobileSidebarClosed}
            >
                <Toolbar.Container
                    ref={toolbarRef}
                    aria-label={sidebarLabel}
                    className="contents has-focus-visible:ring-0"
                    onKeyDownCapture={handlePhoneNavigation}
                >
                    {!sm && (
                        <div
                            ref={mobileControlsRef}
                            className="flex h-15 w-full shrink-0 items-center gap-2 border-b border-bdr-soft px-3.5"
                            onFocusCapture={(event) => {
                                const target = event.target;
                                focusedMobileControlRef.current =
                                    target === closeButtonRef.current
                                        ? 'close'
                                        : target === projectSwitcherButtonRef.current
                                          ? 'switcher'
                                          : undefined;
                            }}
                            onBlurCapture={(event) => {
                                const destination = event.relatedTarget;
                                if (
                                    destination != null &&
                                    destination !== document.body &&
                                    !(destination instanceof Node && event.currentTarget.contains(destination))
                                ) {
                                    focusedMobileControlRef.current = undefined;
                                }
                            }}
                        >
                            <Toolbar.Item asChild>
                                <Toggle
                                    ref={closeButtonRef}
                                    data-sidebar-control="close"
                                    className="data-[active=true]:text-main active:text-main size-9 shrink-0 p-0 active:bg-transparent data-[active=true]:bg-transparent"
                                    size="md"
                                    aria-label={closeSidebarLabel}
                                    aria-controls={BROWSE_SIDEBAR_ID}
                                    aria-expanded={isOpen}
                                    pressed={isOpen}
                                    onPressedChange={closeSidebar}
                                >
                                    <X className="size-5" strokeWidth={1.5} />
                                </Toggle>
                            </Toolbar.Item>
                            {!noProjectMode && (
                                <>
                                    <span
                                        title={activeProjectName}
                                        className="block flex-1 font-semibold min-w-0 truncate"
                                    >
                                        {activeProjectName}
                                    </span>
                                    <Toolbar.Item asChild disabled={!hasMultipleProjects}>
                                        <IconButton
                                            ref={projectSwitcherButtonRef}
                                            data-sidebar-control="switcher"
                                            className="shrink-0"
                                            size="sm"
                                            icon={ArrowLeftRight}
                                            iconSize={20}
                                            onClick={() => setProjectSelectionDialogOpen(true)}
                                            aria-label={projectAriaLabel}
                                        />
                                    </Toolbar.Item>
                                </>
                            )}
                        </div>
                    )}
                    <div className="hidden sm:contents">
                        {noProjectMode ? (
                            <DefaultProjectIcon className="size-7.5 sm:size-8 flex-shrink-0 sm:my-1.75 sm:ml-0" />
                        ) : (
                            <ProjectIcon
                                projectName={activeProject?.getName()}
                                language={activeProject?.getLanguage()}
                                hasIcon={!!activeProjectIcon}
                                iconHash={activeProjectIcon?.getSha512()}
                                className="max-sm:size-7.5 flex-shrink-0 sm:my-1.75 sm:ml-0"
                            />
                        )}
                    </div>
                    <span
                        title={applicationName}
                        className="my-1.5 max-w-full overflow-hidden text-ellipsis text-right text-nowrap text-base font-semibold sm:my-0 sm:ml-0 sm:max-w-none sm:overflow-visible sm:text-left sm:text-clip sm:[writing-mode:vertical-lr] max-sm:hidden"
                    >
                        {applicationName}
                    </span>
                    <div className="flex h-full w-full max-w-full flex-col justify-between px-3.5 sm:w-auto sm:px-0">
                        {/* Widgets */}
                        <div className="flex flex-col items-start sm:items-center sm:gap-2">
                            {mainWidgets.map((widget) => {
                                const widgetKey = getWidgetKey(widget);

                                return (
                                    <Tooltip
                                        key={widgetKey}
                                        delay={300}
                                        value={widget.getDisplayName()}
                                        side="right"
                                        className="max-sm:hidden"
                                        disabled={!sm}
                                    >
                                        <Toolbar.Item asChild>
                                            <WidgetButton
                                                data-sidebar-widget
                                                className={WIDGET_FOCUS_CLASS_NAME}
                                                label={widget.getDisplayName()}
                                                icon={getWidgetIcon(widget)}
                                                active={widgetKey === activeWidgetId}
                                                iconUrl={widget.getIconUrl() && widget.getFullIconUrl()}
                                                onClick={() => {
                                                    setActiveWidget(widget);
                                                    closeSidebar();
                                                }}
                                            />
                                        </Toolbar.Item>
                                    </Tooltip>
                                );
                            })}
                        </div>
                        {/* Footer */}
                        <div className="flex gap-1 sm:flex-col">
                            {footerWidget && (
                                <Tooltip
                                    delay={300}
                                    value={footerWidget.getDisplayName()}
                                    side="right"
                                    className="max-sm:hidden"
                                    disabled={!sm}
                                >
                                    <Toolbar.Item asChild>
                                        <WidgetButton
                                            data-sidebar-widget
                                            className={WIDGET_FOCUS_CLASS_NAME}
                                            label={footerWidget.getDisplayName()}
                                            active={isFooterWidgetActive}
                                            icon={getWidgetIcon(footerWidget)}
                                            iconUrl={footerWidget.getIconUrl() && footerWidget.getFullIconUrl()}
                                            mobileTrailing={
                                                <span
                                                    className={cn(
                                                        'block max-w-[60px] overflow-hidden text-right text-xs font-normal text-nowrap text-ellipsis',
                                                        !isFooterWidgetActive && 'text-subtle',
                                                    )}
                                                    aria-hidden="true"
                                                >
                                                    {version}
                                                </span>
                                            }
                                            onClick={() => {
                                                setActiveWidget(footerWidget);
                                                closeSidebar();
                                            }}
                                        />
                                    </Toolbar.Item>
                                </Tooltip>
                            )}
                            {sm ? (
                                <Tooltip delay={300} value={version} side="right">
                                    <Toolbar.Item asChild>
                                        <p
                                            ref={versionRef}
                                            data-sidebar-version
                                            className="max-w-[40px] overflow-hidden text-center text-xs text-nowrap text-ellipsis text-subtle decoration-2 underline-offset-2 focus-visible:underline"
                                        >
                                            {version}
                                        </p>
                                    </Toolbar.Item>
                                </Tooltip>
                            ) : (
                                <p className="sr-only">{version}</p>
                            )}
                        </div>
                    </div>
                </Toolbar.Container>
            </nav>
        </>
    );
};

export const BrowseSidebar = (): ReactElement => (
    <Toolbar.Root orientation="vertical" loop={false}>
        <BrowseSidebarContent />
    </Toolbar.Root>
);

BrowseSidebar.displayName = 'BrowseSidebar';
