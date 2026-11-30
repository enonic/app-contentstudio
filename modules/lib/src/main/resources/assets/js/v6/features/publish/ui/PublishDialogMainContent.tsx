import { Button, Checkbox, Dialog, FilledSquareCheck, GridList, IconButton, Menu, TextArea } from '@enonic/ui';
import { useStore } from '@nanostores/preact';
import { Calendar, ChevronDown, CornerDownRight, Plus, Square, X } from 'lucide-react';
import { useEffect, useId, useRef, useState, type ReactElement } from 'react';
import { useBreakpoints } from '../../../shared/lib/hooks/useBreakpoints';
import { useI18n } from '../../../shared/lib/hooks/useI18n';
import { $config } from '../../../shared/config';
import { useDialogInitialFocus } from '../../../shared/lib/hooks/useDialogInitialFocus';
import {
    applyDraftPublishDialogSelection,
    cancelDraftPublishDialogSelection,
    clearPublishSchedule,
    excludeInProgressPublishItems,
    excludeInvalidPublishItems,
    excludeNotPublishablePublishItems,
    loadMoreDependants,
    loadMoreDescendants,
    markAllAsReadyInProgressPublishItems,
    removePublishDialogItem,
    reloadPublishDialogData,
    setPublishDialogDependantItemSelected,
    setPublishDialogItemSelected,
    setPublishDialogItemWithChildrenSelected,
    setPublishDialogMessage,
    setPublishSchedule,
    togglePublishDialogDependantsSelection,
    togglePublishDialogShowExcluded,
} from '../model/publishDialog.commands';
import {
    $dependantPublishItems,
    $hasExcludedDependantItems,
    $hasMoreDependants,
    $hasMoreDescendants,
    $hasSchedulableItems,
    $isPublishChecking,
    $isPublishReady,
    $isPublishSelectionSynced,
    $primaryPublishRows,
    $publishCheckErrors,
    $publishDependantsSelection,
    $publishDialog,
    $showPublishDependantsExcluded,
    $totalPublishableItems,
} from '../model/publishDialog.store';
import { ContentRow, DependantsSeparator, SplitList } from '../../shared/lists';
import { DependantsSelectAll } from '../../../shared/ui/dialogs/dependants/DependantsSelectAll';
import { SelectionStatusBar } from '../../../shared/ui/dialogs/status-bar/SelectionStatusBar';
import { PublishDialogItemStatus } from './PublishDialogItemStatus';
import { PublishScheduleForm } from './PublishScheduleForm';

type PublishDialogMainContentProps = {
    onPublish: () => void;
    'data-component'?: string;
};

const PUBLISH_DIALOG_MAIN_CONTENT_NAME = 'PublishDialogMainContent';

export const PublishDialogMainContent = ({
    onPublish,
    'data-component': componentName = PUBLISH_DIALOG_MAIN_CONTENT_NAME,
}: PublishDialogMainContentProps): ReactElement => {
    const { failed, message, tree } = useStore($publishDialog, { keys: ['failed', 'message', 'tree'] });
    const loading = useStore($isPublishChecking);
    const isPublishReady = useStore($isPublishReady);
    const { allowContentUpdate, defaultPublishFromTime } = useStore($config, {
        keys: ['allowContentUpdate', 'defaultPublishFromTime'],
    });
    const primaryRows = useStore($primaryPublishRows);
    const mainItemsCount = primaryRows.filter((row) => row.kind === 'main').length;
    const dependantItems = useStore($dependantPublishItems);
    const hasMoreDescendants = useStore($hasMoreDescendants);
    const hasMoreDependants = useStore($hasMoreDependants);
    const publishCount = useStore($totalPublishableItems);
    const hasSchedulableItems = useStore($hasSchedulableItems);
    const hasExcludedItems = useStore($hasExcludedDependantItems);
    const showExcluded = useStore($showPublishDependantsExcluded);
    const dependantsSelection = useStore($publishDependantsSelection);
    const { md } = useBreakpoints();

    const isSelectionSynced = useStore($isPublishSelectionSynced);

    const { invalid, inProgress, noPermissions } = useStore($publishCheckErrors);
    const { schedule } = useStore($publishDialog, { keys: ['schedule'] });
    const scheduleMode = schedule !== undefined;
    const showScheduleButton = scheduleMode || hasSchedulableItems;
    const firstScheduleInputRef = useRef<HTMLInputElement>(null);
    const wasScheduleMode = useRef(scheduleMode);

    const scheduleKeyboardActivation = useRef(false);
    const [showComment, setShowComment] = useState(false);
    const commentTextareaRef = useRef<HTMLTextAreaElement>(null);

    const visibleDependantItems = dependantItems.filter(
        (item) => !item.hidden && (showExcluded || !item.excludedByDefault),
    );
    const hasVisibleDependantItems = visibleDependantItems.length > 0;

    useEffect(() => {
        if (scheduleMode && !wasScheduleMode.current && scheduleKeyboardActivation.current) {
            requestAnimationFrame(() => firstScheduleInputRef.current?.focus());
        }
        scheduleKeyboardActivation.current = false;
        wasScheduleMode.current = scheduleMode;
    }, [scheduleMode]);

    useEffect(() => {
        if (showComment && commentTextareaRef.current) {
            commentTextareaRef.current.focus();
            commentTextareaRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
    }, [showComment]);

    const handleToggleComment = () => {
        if (showComment) {
            setPublishDialogMessage(undefined);
        }
        setShowComment((prev) => !prev);
    };

    const title = useI18n('dialog.publish');
    const separatorLabel = useI18n('dialog.dependencies');
    const allExcludedMessage = useI18n('dialog.dependencies.allExcluded');
    const scheduleLabel = useI18n('action.schedule');
    const confirmScheduleLabel = useI18n('action.schedule.confirm');
    const cancelScheduleLabel = useI18n('action.schedule.cancel');
    const publishLabelSingle = useI18n('action.publishNow');
    const publishLabelMultiple = useI18n('action.publishNowCount', publishCount);
    const publishLabel = publishCount > 1 ? publishLabelMultiple : publishLabelSingle;
    const includeChildrenLabel = useI18n('dialog.includeChildren');
    const commentLabel = useI18n('field.comment.label');
    const commentPlaceholder = useI18n('field.comment.placeholder');
    const addCommentLabel = useI18n('action.comment.add');
    const removeCommentLabel = useI18n('action.comment.remove');
    const commentToggleLabel = showComment ? removeCommentLabel : addCommentLabel;
    const moreActionsLabel = useI18n('tooltip.moreActions');
    const actionButtonRef = useRef<HTMLButtonElement>(null);
    const applyButtonRef = useRef<HTMLButtonElement>(null);
    const inProgressExcludeButtonRef = useRef<HTMLButtonElement>(null);
    const invalidExcludeButtonRef = useRef<HTMLButtonElement>(null);
    const noPermissionsExcludeButtonRef = useRef<HTMLButtonElement>(null);
    const markAsReadyButtonRef = useRef<HTMLButtonElement>(null);
    const retryButtonRef = useRef<HTMLButtonElement>(null);
    const handleOpenAutoFocus = useDialogInitialFocus(
        [
            actionButtonRef,
            applyButtonRef,
            inProgressExcludeButtonRef,
            markAsReadyButtonRef,
            invalidExcludeButtonRef,
            noPermissionsExcludeButtonRef,
            retryButtonRef,
            firstScheduleInputRef,
        ],
        isPublishReady,
    );

    const handleSchedule = () => {
        if (scheduleMode) {
            clearPublishSchedule();
        } else {
            setPublishSchedule({});
        }
    };

    const baseId = useId();
    const titleId = `${PUBLISH_DIALOG_MAIN_CONTENT_NAME}-${baseId}-title`;

    return (
        <Dialog.Content
            className="w-full h-full max-sm:max-h-none sm:h-fit md:min-w-180 md:max-w-184 md:max-h-[85vh] lg:max-w-220"
            data-component={componentName}
            onOpenAutoFocus={handleOpenAutoFocus}
        >
            <Dialog.DefaultHeader titleId={titleId} title={title} withClose />

            <SelectionStatusBar
                applyButtonRef={applyButtonRef}
                retryButtonRef={retryButtonRef}
                editing={!isSelectionSynced}
                failed={failed}
                loading={loading}
                showReady={isPublishReady}
                onApply={applyDraftPublishDialogSelection}
                onCancel={cancelDraftPublishDialogSelection}
                onRetry={() => void reloadPublishDialogData()}
                errors={{
                    inProgress: {
                        ...inProgress,
                        excludeButtonRef: inProgressExcludeButtonRef,
                        markAsReadyButtonRef,
                        onMarkAsReady: allowContentUpdate
                            ? () => void markAllAsReadyInProgressPublishItems()
                            : undefined,
                        onExclude: () => excludeInProgressPublishItems(),
                    },
                    invalid: {
                        ...invalid,
                        excludeButtonRef: invalidExcludeButtonRef,
                        onExclude: () => excludeInvalidPublishItems(),
                    },
                    noPermissions: {
                        ...noPermissions,
                        excludeButtonRef: noPermissionsExcludeButtonRef,
                        onExclude: () => excludeNotPublishablePublishItems(),
                    },
                }}
            />

            <Dialog.Body className="flex flex-col gap-y-2.5 md:gap-y-10 px-1.5 -mx-1.5 rounded-sm outline-none overflow-y-hidden md:overflow-y-auto focus:ring-2 focus:ring-ring/10 focus:ring-inset">
                <div className="min-h-0 flex-1 overflow-y-auto md:contents">
                    <SplitList>
                        <SplitList.Primary
                            items={primaryRows}
                            getItemId={({ item }) => item.id}
                            disabled={loading}
                            loading={loading}
                            hasMore={hasMoreDescendants}
                            onEndReached={loadMoreDescendants}
                            renderRow={(row) => {
                                if (row.kind === 'descendant') {
                                    return (
                                        <ContentRow
                                            key={row.item.id}
                                            content={row.item.content}
                                            id={row.item.id}
                                            disabled={loading}
                                            layout="mobile-selectable-status-below"
                                        >
                                            <ContentRow.Checkbox
                                                checked={row.item.included}
                                                onCheckedChange={(checked) =>
                                                    setPublishDialogDependantItemSelected(
                                                        row.item.content.getContentId(),
                                                        checked,
                                                    )
                                                }
                                                disabled={row.item.required || loading}
                                            />
                                            <ContentRow.Label action="edit" variant="detailed" />
                                            <PublishDialogItemStatus />
                                        </ContentRow>
                                    );
                                }

                                const { item } = row;
                                const showChildrenCheckbox =
                                    !tree && item.hasUnpublishedChildren && item.content.hasChildren();
                                return (
                                    <>
                                        <ContentRow
                                            key={item.id}
                                            content={item.content}
                                            id={item.id}
                                            disabled={loading}
                                            layout={tree ? 'mobile-selectable-status-below' : 'mobile-status-below'}
                                        >
                                            {tree && (
                                                <ContentRow.Checkbox
                                                    checked={item.included}
                                                    onCheckedChange={(checked) =>
                                                        setPublishDialogItemSelected(
                                                            item.content.getContentId(),
                                                            checked,
                                                        )
                                                    }
                                                    disabled={item.required || loading}
                                                />
                                            )}
                                            <ContentRow.Label action="edit" variant="detailed" />
                                            <PublishDialogItemStatus />
                                            {!tree && (
                                                <ContentRow.RemoveButton
                                                    onRemove={() =>
                                                        removePublishDialogItem(item.content.getContentId())
                                                    }
                                                    disabled={item.required || loading || mainItemsCount === 1}
                                                />
                                            )}
                                        </ContentRow>

                                        {showChildrenCheckbox && (
                                            <GridList.Row
                                                id={`${item.id}-children`}
                                                disabled={loading || !item.included}
                                                className="gap-3 px-2.5 -mt-1"
                                            >
                                                <GridList.Cell className="pl-2.5 flex items-center gap-2.5">
                                                    <CornerDownRight className="size-4 shrink-0" />
                                                    <GridList.Action>
                                                        <Checkbox
                                                            className="font-semibold"
                                                            checked={item.childrenIncluded}
                                                            onCheckedChange={(enabled) =>
                                                                setPublishDialogItemWithChildrenSelected(
                                                                    item.content.getContentId(),
                                                                    enabled === true,
                                                                )
                                                            }
                                                            disabled={item.required || loading || !item.included}
                                                            label={includeChildrenLabel}
                                                        />
                                                    </GridList.Action>
                                                </GridList.Cell>
                                            </GridList.Row>
                                        )}
                                    </>
                                );
                            }}
                        />

                        <DependantsSeparator
                            label={separatorLabel}
                            hasExcluded={hasExcludedItems && isSelectionSynced}
                            showExcluded={showExcluded}
                            onToggleExcluded={togglePublishDialogShowExcluded}
                            hidden={!hasVisibleDependantItems && !hasExcludedItems}
                            disabled={loading}
                        />

                        {(hasVisibleDependantItems || hasExcludedItems) && (
                            <div>
                                {dependantsSelection.count > 0 && (
                                    <DependantsSelectAll
                                        selection={dependantsSelection}
                                        onToggle={togglePublishDialogDependantsSelection}
                                        disabled={loading}
                                    />
                                )}

                                <SplitList.Secondary
                                    items={visibleDependantItems}
                                    getItemId={(item) => item.id}
                                    emptyMessage={hasExcludedItems ? allExcludedMessage : undefined}
                                    disabled={loading}
                                    loading={loading}
                                    hasMore={hasMoreDependants}
                                    onEndReached={loadMoreDependants}
                                    renderRow={(item) => (
                                        <ContentRow
                                            key={item.id}
                                            content={item.content}
                                            id={item.id}
                                            disabled={loading}
                                            layout="mobile-selectable-status-below"
                                        >
                                            <ContentRow.Checkbox
                                                checked={item.included}
                                                onCheckedChange={(checked) =>
                                                    setPublishDialogDependantItemSelected(
                                                        item.content.getContentId(),
                                                        checked,
                                                    )
                                                }
                                                disabled={item.required || loading}
                                            />
                                            <ContentRow.Label action="edit" />
                                            <PublishDialogItemStatus />
                                        </ContentRow>
                                    )}
                                />
                            </div>
                        )}
                    </SplitList>
                </div>

                {showComment && (
                    <TextArea
                        ref={commentTextareaRef}
                        label={commentLabel}
                        value={message ?? ''}
                        onInput={(e) => setPublishDialogMessage(e.currentTarget.value)}
                        placeholder={commentPlaceholder}
                        rows={2}
                        className="mb-2"
                    />
                )}
                {scheduleMode && (
                    <div className="flex flex-col gap-2">
                        {md && <h2 className="text-main text-base font-semibold">{scheduleLabel}</h2>}
                        <PublishScheduleForm
                            firstInputRef={firstScheduleInputRef}
                            defaultTimeValue={defaultPublishFromTime}
                        />
                    </div>
                )}
            </Dialog.Body>
            <Dialog.Footer>
                <Dialog.Shortcut shortcut="secondary" asChild>
                    <Button
                        className={md ? undefined : 'sr-only'}
                        tabIndex={md ? undefined : -1}
                        label={commentToggleLabel}
                        endIcon={showComment ? X : Plus}
                        variant="outline"
                        onClick={handleToggleComment}
                    />
                </Dialog.Shortcut>
                {md ? (
                    <>
                        {showScheduleButton && (
                            <Button
                                className="ml-auto"
                                label={scheduleMode ? cancelScheduleLabel : scheduleLabel}
                                variant="outline"
                                onClick={handleSchedule}
                                onKeyDown={(event) => {
                                    if (event.key === 'Enter' || event.key === ' ') {
                                        scheduleKeyboardActivation.current = true;
                                    }
                                }}
                                onPointerDown={() => {
                                    scheduleKeyboardActivation.current = false;
                                }}
                                endIcon={!scheduleMode && Calendar}
                                disabled={!scheduleMode && !isPublishReady}
                            />
                        )}
                        <Dialog.Shortcut asChild>
                            <Button
                                className={showScheduleButton ? undefined : 'ml-auto'}
                                label={scheduleMode ? confirmScheduleLabel : publishLabel}
                                variant="solid"
                                onClick={onPublish}
                                disabled={!isPublishReady}
                                ref={actionButtonRef}
                            />
                        </Dialog.Shortcut>
                    </>
                ) : (
                    <div className="ml-auto flex items-stretch">
                        <Dialog.Shortcut asChild>
                            <Button
                                className="rounded-r-none border-r-0 focus-visible:z-1"
                                label={scheduleMode ? confirmScheduleLabel : publishLabel}
                                variant="solid"
                                onClick={onPublish}
                                disabled={!isPublishReady}
                                ref={actionButtonRef}
                            />
                        </Dialog.Shortcut>
                        <Menu>
                            <Menu.Trigger asChild>
                                <IconButton
                                    className="rounded-l-none p-0"
                                    aria-label={moreActionsLabel}
                                    icon={ChevronDown}
                                    variant="solid"
                                />
                            </Menu.Trigger>
                            <Menu.Portal>
                                <Menu.Content align="end">
                                    <Menu.Item
                                        className="font-semibold text-base px-4.5 py-1 gap-2.5"
                                        role="menuitemcheckbox"
                                        aria-checked={showComment}
                                        onSelect={(event) => {
                                            event.preventDefault();
                                            handleToggleComment();
                                        }}
                                    >
                                        <span className="flex-1">{commentLabel}</span>
                                        {showComment ? (
                                            <FilledSquareCheck className="size-4" />
                                        ) : (
                                            <Square className="size-4" />
                                        )}
                                    </Menu.Item>
                                    {showScheduleButton && (
                                        <Menu.Item
                                            className="font-semibold text-base px-4.5 py-1 gap-2.5"
                                            role="menuitemcheckbox"
                                            aria-checked={scheduleMode}
                                            disabled={!scheduleMode && !isPublishReady}
                                            onSelect={(event) => {
                                                event.preventDefault();
                                                handleSchedule();
                                            }}
                                        >
                                            <span className="flex-1">{scheduleLabel}</span>
                                            {scheduleMode ? (
                                                <FilledSquareCheck className="size-4" />
                                            ) : (
                                                <Square className="size-4" />
                                            )}
                                        </Menu.Item>
                                    )}
                                </Menu.Content>
                            </Menu.Portal>
                        </Menu>
                    </div>
                )}
            </Dialog.Footer>
        </Dialog.Content>
    );
};

PublishDialogMainContent.displayName = PUBLISH_DIALOG_MAIN_CONTENT_NAME;
