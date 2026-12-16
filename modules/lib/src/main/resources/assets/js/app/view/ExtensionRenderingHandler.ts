import { DivEl } from '@enonic/lib-admin-ui/dom/DivEl';
import { type Element } from '@enonic/lib-admin-ui/dom/Element';
import { type IFrameEl } from '@enonic/lib-admin-ui/dom/IFrameEl';
import { type Extension } from '@enonic/lib-admin-ui/extension/Extension';
import { type Action } from '@enonic/lib-admin-ui/ui/Action';
import { type Mask } from '@enonic/lib-admin-ui/ui/mask/Mask';
import { i18n } from '@enonic/lib-admin-ui/util/Messages';
import { subscribeResolvedTheme } from '@enonic/ui-utils';
import { type StoreValue } from 'nanostores';
import Q from 'q';
import { PreviewLabelElement } from '../../v6/shared/ui/PreviewLabel';
import {
    $isLivePreviewRenderable,
    $previewResolution,
    clearPreview,
    isFrameRenderable,
    requestPreview,
    whenPreviewSettled,
} from '../../v6/widgets/preview-panel/model/previewResolution.store';
import { getPreviewCandidates } from '../../v6/widgets/inspectors/model/liveViewWidgets.store';
import { describePreviewFailure } from '../../v6/widgets/preview-panel/model/previewFailure';
import { buildPreviewRequest, getPreviewRenderKey } from '../../v6/widgets/preview-panel/model/previewRequest';
import {
    type FailedPreviewResult,
    type PreviewResult,
} from '../../v6/widgets/preview-panel/model/previewResolution.types';
import { applyPreviewImageStyles } from '../../v6/widgets/preview-panel/ui/applyPreviewImageStyles';
import { EmulatedDeviceEvent } from '../../v6/shared/lib/dom/events/registry';
import { PreviewActionHelper } from '../action/PreviewActionHelper';
import { type ContentSummary } from '../content/ContentSummary';
import { ViewExtensionEvent } from '../event/ViewExtensionEvent';
import { RenderingMode } from '../rendering/RenderingMode';
import { EmulatorDevice } from './context/extension/emulator/EmulatorDevice';

export enum PREVIEW_TYPE {
    SUCCESS,
    EMPTY,
    FAILED,
    MISSING,
}

type RenderableListener = (isRenderable: boolean, wasRenderable: boolean) => void;

// Presents the preview resolved by `previewResolution.service` in the renderer's iframe.
export class ExtensionRenderingHandler {
    protected readonly renderer: ExtensionRenderer;

    private previewType: PREVIEW_TYPE;

    private previewHelper: PreviewActionHelper;

    private emptyView: DivEl;

    protected messageView: DivEl;

    private messageLabel: PreviewLabelElement;

    private summary: ContentSummary;

    private lastRenderKey: string;

    protected mode: RenderingMode;

    private readonly renderableListeners = new Map<RenderableListener, () => void>();

    private shownRequestId: number | undefined;

    private appliedRequestId: number | undefined;

    private readonly unsubscribeResolution: () => void;

    constructor(renderer: ExtensionRenderer, previewHelper?: PreviewActionHelper) {
        this.renderer = renderer;
        this.mode = RenderingMode.INLINE;
        this.previewHelper = previewHelper || new PreviewActionHelper();
        this.emptyView = this.createEmptyView();
        this.messageView = this.createErrorView();
        this.setPreviewType(PREVIEW_TYPE.EMPTY);
        this.unsubscribeResolution = $previewResolution.subscribe((state) => this.handleResolutionChange(state));
    }

    public render(summary: ContentSummary, extension: Extension): Promise<boolean> {
        if (!extension || !summary) {
            clearPreview();
            this.setPreviewType(PREVIEW_TYPE.EMPTY);
            return Promise.resolve(false);
        }

        this.summary = summary;
        this.lastRenderKey = getPreviewRenderKey(summary, extension);

        requestPreview(
            buildPreviewRequest({
                summary,
                ...getPreviewCandidates(extension),
                mode: this.mode,
                showFrame: this.shouldShowFrame(extension),
                helper: this.previewHelper,
            }),
        );

        return whenPreviewSettled().then(isFrameRenderable);
    }

    public isItemRenderable(): Q.Promise<boolean> {
        return Q(whenPreviewSettled()).then(isFrameRenderable);
    }

    public layout() {
        this.bindListeners();
        this.renderer.getMask()?.addClass('preview-load-mask');
        this.renderer.getChildrenContainer().appendChildren(this.emptyView, this.messageView);
    }

    public empty() {
        clearPreview();
        this.setPreviewType(PREVIEW_TYPE.EMPTY);
    }

    public destroy(): void {
        this.unsubscribeResolution();
        this.renderableListeners.forEach((unsubscribe) => unsubscribe());
        this.renderableListeners.clear();
        clearPreview();
    }

    protected shouldShowFrame(_extension: Extension): boolean {
        return true;
    }

    private handleResolutionChange({ request, pending, result }: StoreValue<typeof $previewResolution>): void {
        if (pending) {
            if (request.id === this.shownRequestId) return;
            this.shownRequestId = request.id;
            this.renderer.getPreviewAction()?.setEnabled(false);
            if (request.showFrame) {
                this.showMask();
            }
            return;
        }

        if (result == null) {
            this.hideMask();
            return;
        }

        if (result.requestId === this.appliedRequestId) return;
        this.appliedRequestId = result.requestId;

        if (result.kind === 'ready') {
            this.handlePreviewSuccess(result);
        } else {
            this.handlePreviewFailure(result);
        }
    }

    protected createEmptyView(): DivEl {
        return this.createMessageView(i18n('panel.noselection'), 'no-selection-message bg-surface-primary');
    }

    protected createErrorView(): DivEl {
        this.messageLabel = new PreviewLabelElement({
            messages: [this.getDefaultMessage()],
            showIcon: true,
            className: 'text-xl',
        });
        const wrapper = new DivEl('no-preview-message bg-surface-primary');
        wrapper.appendChild(this.messageLabel);
        return wrapper;
    }

    protected createMessageView(message: string, className?: string, showIcon?: boolean): DivEl {
        const wrapper = new DivEl(className);
        const label = new PreviewLabelElement({ messages: [message], showIcon, className: 'text-xl' });
        wrapper.appendChild(label);
        return wrapper;
    }

    protected setPreviewType(previewType: PREVIEW_TYPE, messages?: string[]) {
        this.renderer.removeClass('extension-preview empty-preview message-preview');

        switch (previewType) {
            case PREVIEW_TYPE.SUCCESS: {
                this.renderer.addClass('extension-preview');
                break;
            }
            case PREVIEW_TYPE.FAILED: {
                this.renderer.addClass('message-preview');
                this.showPreviewMessages(
                    messages || [i18n('field.preview.failed'), i18n('field.preview.failed.description')],
                );
                break;
            }
            case PREVIEW_TYPE.MISSING: {
                this.renderer.addClass('message-preview');
                this.showPreviewMessages(
                    messages || [i18n('field.preview.failed'), i18n('field.preview.missing.description')],
                );
                break;
            }
            case PREVIEW_TYPE.EMPTY:
            default: {
                this.renderer.addClass('empty-preview');
                break;
            }
        }

        this.previewType = previewType;
    }

    protected showPreviewMessages(messages: string[]) {
        this.messageLabel.setProps({ messages, showIcon: true });
    }

    protected handlePreviewSuccess(result: Extract<PreviewResult, { kind: 'ready' }>) {
        this.renderer.getPreviewAction()?.setEnabled(true);
        this.setPreviewType(PREVIEW_TYPE.SUCCESS);

        if (!result.showFrame) {
            this.hideMask();
            return;
        }

        this.renderer.getIFrameEl().setSrc(result.frameUrl).setClass(result.mediaType);
    }

    protected handlePreviewFailure(result: FailedPreviewResult) {
        // previewAction was disabled when the request started

        const failure = describePreviewFailure(result);

        if (failure.kind === 'missing') {
            this.setPreviewType(PREVIEW_TYPE.MISSING, failure.messages || [this.getDefaultMessage()]);
        } else if (failure.kind === 'failed') {
            this.setPreviewType(PREVIEW_TYPE.FAILED, failure.messages);
        } else {
            this.setPreviewType(PREVIEW_TYPE.EMPTY);
        }

        this.hideMask();
    }

    protected getDefaultMessage(): string {
        return i18n('field.preview.notAvailable');
    }

    protected handleExtensionEvent(event: ViewExtensionEvent) {
        if (!this.summary) {
            return;
        }

        const extension = event.getExtension();

        // Skip re-render already done by the selection path (#10838).
        if (getPreviewRenderKey(this.summary, extension) === this.lastRenderKey) {
            return;
        }

        void this.render(this.summary, extension);
    }

    protected handleEmulatorEvent(device: EmulatorDevice) {
        if (this.messageView) {
            this.messageView.getEl().setWidth(device.getWidthWithUnits());
            this.messageView.getEl().setHeight(device.getHeightWithUnits());
        }

        // Keep no selection message intact,
        // Since no toolbar shown when no content is selected
        const subjects = [this.renderer.getIFrameEl().getHTMLElement(), this.messageView.getHTMLElement()];

        const isFullscreen = device.equals(EmulatorDevice.getFullscreen()) || !device.isValid();

        subjects.forEach((s) => {
            s.style.width = !isFullscreen ? device.getWidthWithUnits() : '';
            s.style.height = !isFullscreen ? device.getHeightWithUnits() : '';
        });

        this.renderer.getEl().toggleClass('emulated', !isFullscreen);
    }

    protected bindListeners() {
        ViewExtensionEvent.on(this.handleExtensionEvent.bind(this));
        EmulatedDeviceEvent.listen(this.handleEmulatorEvent.bind(this));

        const iframe = this.renderer.getIFrameEl();
        let unsubscribeTheme: () => void;
        iframe.onLoaded((event: UIEvent) => {
            if (this.previewType === PREVIEW_TYPE.EMPTY) {
                return;
            }
            // Subscribe to theme changes to update image background
            unsubscribeTheme = subscribeResolvedTheme(() => {
                if (iframe.getClass() === 'image') {
                    const frameWindow = iframe.getHTMLElement()['contentWindow'];
                    if (frameWindow) {
                        applyPreviewImageStyles(frameWindow);
                    }
                }
            });

            // A late load of the previous page must not lift the mask of a newer request.
            if (!$previewResolution.get().pending) {
                this.hideMask();
            }

            const frameWindow = iframe.getHTMLElement()['contentWindow'];

            switch (iframe.getClass()) {
                case 'image':
                    applyPreviewImageStyles(frameWindow);
                    break;
                case 'text':
                    break;
                default:
                    break;
            }
        });
        iframe.unLoaded(() => unsubscribeTheme?.());
    }

    public showMask() {
        if (this.appliedRequestId != null && this.renderer.hasClass('empty-preview')) {
            return;
        }
        if (this.renderer.isVisible()) {
            this.renderer.getMask()?.show();
            this.renderer.addClass('loading');
        }
    }

    public hideMask() {
        this.renderer.getMask()?.hide();
        this.renderer.removeClass('loading');
    }

    public onRenderableChanged(listener: RenderableListener) {
        if (this.renderableListeners.has(listener)) return;
        const unsubscribe = $isLivePreviewRenderable.listen((isRenderable) => listener(isRenderable, !isRenderable));
        this.renderableListeners.set(listener, unsubscribe);
    }

    public unRenderableChanged(listener: RenderableListener) {
        this.renderableListeners.get(listener)?.();
        this.renderableListeners.delete(listener);
    }
}

export interface ExtensionRenderer extends Element {
    getIFrameEl(): IFrameEl;

    getChildrenContainer(): DivEl;

    getPreviewAction(): Action;

    getMask(): Mask;
}
