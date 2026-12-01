import {
    cn,
    Combobox,
    useCombobox,
    VirtualizedTreeList,
    type ComboboxRootProps,
    type FlatNode,
    useComposedRefs,
} from '@enonic/ui';
import { useStore } from '@nanostores/preact';
import type { RefObject } from 'react';
import {
    forwardRef,
    useCallback,
    useId,
    useMemo,
    useRef,
    useState,
    type HTMLAttributes,
    type ReactElement,
    type ReactNode,
} from 'react';
import { Virtuoso, type VirtuosoHandle } from 'react-virtuoso';
import type { Project } from '../../../../app/settings/data/project/Project';
import { $projects } from '../../../entities/project';
import { projectsToTreeListItems, searchProjectsToListItems } from '../../../shared/lib/url/projects';
import { ProjectLabel } from '../../../entities/project/ui/ProjectLabel';
import { useComboboxCollapse } from './shared/useComboboxCollapse';
import { useI18n } from '../../../shared/lib/hooks/useI18n';

type ProjectSelectorProps = {
    selection: readonly string[];
    onSelectionChange: (selection: readonly string[]) => void;
    selectionMode?: ComboboxRootProps['selectionMode'];
    label?: string;
    description?: ReactNode;
    placeholder?: string;
    emptyLabel?: string;
    closeOnBlur?: boolean;
    inputRef?: RefObject<HTMLInputElement | null>;
    className?: string;
};

const PROJECT_SELECTOR_NAME = 'ProjectSelector';

export const ProjectSelector = (props: ProjectSelectorProps): ReactElement => {
    const {
        selection,
        onSelectionChange,
        selectionMode = 'single',
        label,
        description,
        placeholder,
        emptyLabel,
        closeOnBlur,
        inputRef: externalInputRef,
        className,
    } = props;

    // Hooks
    const { projects } = useStore($projects);
    const baseId = useId();
    const applyLabel = useI18n('action.apply');
    const inputId = `${PROJECT_SELECTOR_NAME}-${baseId}-input`;
    const [searchValue, setSearchValue] = useState<string | undefined>();
    const [expanded, setExpanded] = useState<string[]>([]);
    const virtuosoRef = useRef<VirtuosoHandle>(null);
    const hideCombobox =
        selectionMode === 'single' && selection.some((name) => projects.some((p) => p.getName() === name));
    const { rootRef, inputRef } = useComboboxCollapse(hideCombobox);
    const composedInputRef = useComposedRefs(inputRef, externalInputRef);

    // Items
    // ? Searching matches the whole project set and renders a flat result list, otherwise layers
    // ? nested under a collapsed project would be unreachable by name.
    const items = useMemo(
        () =>
            searchValue
                ? searchProjectsToListItems(projects, searchValue)
                : projectsToTreeListItems(projects, expanded),
        [projects, expanded, searchValue],
    );

    // Handlers
    const handleExpand = (id: string): void => {
        setExpanded((prev) => [...prev, id]);
    };
    const handleCollapse = (id: string): void => {
        setExpanded((prev) => prev.filter((idd) => idd !== id));
    };
    const handleSelectionChange = (next: readonly string[]): void => {
        if (selectionMode === 'single') {
            setSearchValue(undefined);
        }
        onSelectionChange(next);
    };

    return (
        <div
            ref={rootRef}
            tabIndex={-1}
            data-component={PROJECT_SELECTOR_NAME}
            className={cn('flex flex-col gap-2 focus:outline-none', className)}
        >
            {(label || description) && (
                <div className="flex flex-col gap-1">
                    {label && (
                        <label htmlFor={hideCombobox ? undefined : inputId} className="font-semibold">
                            {label}
                        </label>
                    )}
                    {description && <div className="text-sm text-subtle">{description}</div>}
                </div>
            )}
            {!hideCombobox && (
                <Combobox.Root
                    value={searchValue}
                    onChange={setSearchValue}
                    selection={selection}
                    onSelectionChange={handleSelectionChange}
                    contentType="tree"
                    selectionMode={selectionMode}
                    closeOnBlur={closeOnBlur}
                >
                    <Combobox.Content>
                        <Combobox.Control>
                            <Combobox.Search>
                                <Combobox.SearchIcon />
                                <Combobox.Input ref={composedInputRef} id={inputId} placeholder={placeholder} />
                                <Combobox.Apply label={applyLabel} />
                                <Combobox.Toggle />
                            </Combobox.Search>
                        </Combobox.Control>
                        <Combobox.Portal>
                            <Combobox.Popup className="mt-1.5">
                                <ProjectSelectorTreeContent
                                    items={items}
                                    handleExpand={handleExpand}
                                    handleCollapse={handleCollapse}
                                    selectionMode={selectionMode}
                                    emptyLabel={emptyLabel}
                                    virtuosoRef={virtuosoRef}
                                />
                            </Combobox.Popup>
                        </Combobox.Portal>
                    </Combobox.Content>
                </Combobox.Root>
            )}
        </div>
    );
};

ProjectSelector.displayName = PROJECT_SELECTOR_NAME;

type ProjectSelectorTreeContentProps = {
    items: FlatNode<Readonly<Project>>[];
    handleExpand: (id: string) => void;
    handleCollapse: (id: string) => void;
    selectionMode: ComboboxRootProps['selectionMode'];
    virtuosoRef: React.RefObject<VirtuosoHandle>;
    emptyLabel?: string;
};
const ProjectSelectorTreeContent = (props: ProjectSelectorTreeContentProps): ReactElement => {
    const { items, handleExpand, handleCollapse, selectionMode, virtuosoRef, emptyLabel } = props;

    const { selection, onSelectionChange } = useCombobox();

    const handleTreeSelectionChange = useCallback(
        (newSelection: ReadonlySet<string>) => {
            onSelectionChange(Array.from(newSelection));
        },
        [onSelectionChange],
    );

    // Tree Height
    const nodesCount = items.length;
    const treeHeight = useMemo(() => {
        const contentHeight =
            nodesCount === 0
                ? ROW_HEIGHT + PADDING
                : nodesCount * ROW_HEIGHT + Math.max(nodesCount - 1, 0) * GAP + PADDING;

        return Math.min(contentHeight, MAX_HEIGHT);
    }, [nodesCount]);

    return (
        <Combobox.TreeContent style={{ height: treeHeight }}>
            <VirtualizedTreeList
                items={items}
                preserveFilteredSelection
                selection={selection}
                onSelectionChange={handleTreeSelectionChange}
                clearSelectionOnEscape={false}
                selectionMode={selectionMode === 'single' ? 'single' : 'multiple'}
                rowClickSelection="toggle"
                onExpand={handleExpand}
                onCollapse={handleCollapse}
                virtuosoRef={virtuosoRef}
                className="h-full"
            >
                {({ items, getItemProps, containerProps }) =>
                    items.length > 0 ? (
                        <Virtuoso<FlatNode<Readonly<Project>>>
                            ref={virtuosoRef}
                            data={items}
                            components={virtuosoComponents}
                            {...containerProps}
                            className={cn('h-full', containerProps.className)}
                            itemContent={(index, node) => {
                                if (!node.data) return;

                                const itemProps = getItemProps(index, node);

                                return (
                                    <VirtualizedTreeList.Row {...itemProps}>
                                        <VirtualizedTreeList.RowLeft>
                                            <VirtualizedTreeList.RowLevelSpacer level={node.level} />
                                            <VirtualizedTreeList.RowExpandControl
                                                expanded={node.isExpanded}
                                                hasChildren={node.hasChildren}
                                                onToggle={() =>
                                                    node.isExpanded ? handleCollapse(node.id) : handleExpand(node.id)
                                                }
                                                selected={itemProps.selected}
                                            />
                                        </VirtualizedTreeList.RowLeft>

                                        <VirtualizedTreeList.RowContent>
                                            <ProjectLabel project={node.data} />
                                        </VirtualizedTreeList.RowContent>

                                        {selectionMode !== 'single' && (
                                            <VirtualizedTreeList.RowRight>
                                                <VirtualizedTreeList.RowSelectionControl rowId={node.id} />
                                            </VirtualizedTreeList.RowRight>
                                        )}
                                    </VirtualizedTreeList.Row>
                                );
                            }}
                        />
                    ) : (
                        <div className="p-4 text-sm text-subtle">{emptyLabel}</div>
                    )
                }
            </VirtualizedTreeList>
        </Combobox.TreeContent>
    );
};

//
// * Virtuoso
//

const ROW_HEIGHT = 50;
const MAX_HEIGHT = 240;
const GAP = 6;
const PADDING = 8;

const virtuosoComponents = {
    Scroller: forwardRef<HTMLDivElement, HTMLAttributes<HTMLDivElement>>(
        ({ style, children, className, ...props }, ref) => (
            <div ref={ref} {...props} style={style} className={cn('rounded-sm *:p-1', className)}>
                {children}
            </div>
        ),
    ),
    List: forwardRef<HTMLDivElement, HTMLAttributes<HTMLDivElement>>(
        ({ style, children, className, ...props }, ref) => (
            <div ref={ref} {...props} style={style} className={cn('flex flex-col gap-y-1.5', className)}>
                {children}
            </div>
        ),
    ),
};
