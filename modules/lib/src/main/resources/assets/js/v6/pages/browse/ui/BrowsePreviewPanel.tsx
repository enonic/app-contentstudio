import { ResponsiveManager } from '@enonic/lib-admin-ui/ui/responsive/ResponsiveManager';
import { createHostBus, type HostBus } from '@enonic/page-editor/protocol';
import { cn, IdProvider } from '@enonic/ui';
import { subscribeResolvedTheme } from '@enonic/ui-utils';
import { useStore } from '@nanostores/preact';
import { LoaderCircle } from 'lucide-react';
import { type CSSProperties, type ReactElement, useCallback, useEffect, useRef, useState } from 'react';
import { EmulatorDevice } from '../../../../app/view/context/extension/emulator/EmulatorDevice';
import { EmulatedDeviceEvent } from '../../../shared/lib/dom/events/registry';
import { useI18n } from '../../../shared/lib/hooks/useI18n';
import { PreviewLabel } from '../../../shared/ui/PreviewLabel';
import {
    $browsePreviewItem,
    $browsePreviewView,
    $isBrowsePreviewLoading,
    markBrowsePreviewFrameLoaded,
    refreshBrowsePreview,
    selectBrowsePreviewPath,
} from '../model/browsePreview.store';
import { applyPreviewImageStyles } from '../../../widgets/preview-panel/ui/applyPreviewImageStyles';
import { PreviewToolbar } from '../../../widgets/preview-panel/ui/PreviewToolbar';

const BROWSE_PREVIEW_PANEL_NAME = 'BrowsePreviewPanel';
const IMAGE_MEDIA_TYPE = 'image';
const FRAME_RELOAD_DELAY_MS = 50;

const isEmulatedDevice = (device: EmulatorDevice | undefined): device is EmulatorDevice =>
    device != null && device.isValid() && !device.equals(EmulatorDevice.getFullscreen());

// ! The frame keeps the media type as its only class, so its styles come from the wrapper.
const FRAME_CLASS_NAME =
    '[&>iframe]:size-full [&>iframe]:mx-auto [&>iframe]:border-0 [&>iframe]:bg-surface-neutral [&>iframe]:transition-[width,height] [&>iframe]:duration-100';

export const BrowsePreviewPanel = (): ReactElement => {
    const item = useStore($browsePreviewItem);
    const view = useStore($browsePreviewView);
    const isLoading = useStore($isBrowsePreviewLoading);

    const noSelectionText = useI18n('panel.noselection');
    const notAvailableText = useI18n('field.preview.notAvailable');
    const failedText = useI18n('field.preview.failed');
    const failedDescriptionText = useI18n('field.preview.failed.description');

    const [device, setDevice] = useState<EmulatorDevice>();
    const frameRef = useRef<HTMLIFrameElement>(null);
    const busRef = useRef<HostBus>(undefined);

    const isFrame = view.kind === 'frame';
    const mediaType = isFrame ? view.mediaType : undefined;
    const isImage = mediaType === IMAGE_MEDIA_TYPE;

    const isEmulated = isEmulatedDevice(device);
    const emulatedSize: CSSProperties | undefined = isEmulated
        ? { width: device.getWidthWithUnits(), height: device.getHeightWithUnits() }
        : undefined;

    useEffect(() => EmulatedDeviceEvent.listen(setDevice), []);

    useEffect(() => () => busRef.current?.destroy(), []);

    // Hosted legacy content re-measures only on ResponsiveManager events.
    useEffect(() => {
        if (item != null) ResponsiveManager.fireResizeEvent();
    }, [item]);

    // ! One frame for the whole life of the panel, loaded again for every request.
    // The url is set in the store listener, not after a render: a late load of the previous
    // page must not arrive between the result and the new url.
    useEffect(() => {
        let appliedRequestId: number | undefined;
        let timer: number | undefined;

        const unsubscribe = $browsePreviewView.subscribe((current) => {
            const frame = frameRef.current;
            if (frame == null || current.kind !== 'frame' || current.requestId === appliedRequestId) return;
            appliedRequestId = current.requestId;

            window.clearTimeout(timer);

            if (frame.getAttribute('src') !== current.url) {
                frame.setAttribute('src', current.url);
                return;
            }

            // The site engine answers with the same url, so an equal url is set again after a reset.
            frame.setAttribute('src', '');
            timer = window.setTimeout(() => frame.setAttribute('src', current.url), FRAME_RELOAD_DELAY_MS);
        });

        return () => {
            unsubscribe();
            window.clearTimeout(timer);
        };
    }, []);

    useEffect(() => {
        if (!isImage) return;

        return subscribeResolvedTheme(() => applyPreviewImageStyles(frameRef.current?.contentWindow));
    }, [isImage]);

    const handleLoad = useCallback(() => {
        const frame = frameRef.current;
        if (frame == null) return;

        busRef.current?.destroy();
        busRef.current = undefined;

        const remote = frame.contentWindow;
        if (remote != null) {
            const remoteOrigin = frame.src ? new URL(frame.src, window.location.href).origin : window.location.origin;

            busRef.current = createHostBus({ remote, remoteOrigin });
            busRef.current.on('preview-path-changed', ({ path }) => selectBrowsePreviewPath(path));
        }

        markBrowsePreviewFrameLoaded();

        const current = $browsePreviewView.get();
        if (current.kind === 'frame' && current.mediaType === IMAGE_MEDIA_TYPE) {
            applyPreviewImageStyles(remote);
        }
    }, []);

    const messages =
        view.kind === 'message'
            ? (view.messages ?? (view.reason === 'missing' ? [notAvailableText] : [failedText, failedDescriptionText]))
            : [];

    return (
        <div
            data-component={BROWSE_PREVIEW_PANEL_NAME}
            className={cn(
                'flex flex-col size-full overflow-hidden',
                isEmulated ? 'bg-[#53585f]' : 'bg-surface-neutral',
            )}
        >
            <IdProvider prefix="PreviewToolbar">
                <PreviewToolbar item={item} onRefresh={refreshBrowsePreview} hideInMobileMode />
            </IdProvider>
            <div className="relative grow min-h-0">
                <div
                    className={cn(
                        'flex size-full transition-opacity duration-300',
                        FRAME_CLASS_NAME,
                        isFrame ? '[&>iframe]:block' : '[&>iframe]:hidden',
                        isLoading && 'invisible opacity-0',
                        isEmulated && 'overflow-auto bg-[#53585f] [&>iframe]:flex-none',
                    )}
                >
                    <iframe ref={frameRef} className={mediaType} style={emulatedSize} onLoad={handleLoad} />
                    {view.kind === 'message' && (
                        <div
                            data-component={`${BROWSE_PREVIEW_PANEL_NAME}.Message`}
                            className="flex flex-col items-center justify-center size-full mx-auto bg-surface-primary transition-[width,height] duration-100"
                            style={emulatedSize}
                        >
                            <PreviewLabel messages={messages} showIcon className="text-xl" />
                        </div>
                    )}
                    {view.kind === 'empty' && (
                        <div
                            data-component={`${BROWSE_PREVIEW_PANEL_NAME}.Empty`}
                            className="flex flex-col items-center justify-center size-full bg-surface-primary"
                        >
                            <PreviewLabel messages={[noSelectionText]} className="text-xl" />
                        </div>
                    )}
                </div>
                {isLoading && (
                    <div role="status" className="absolute inset-0 flex items-center justify-center">
                        <LoaderCircle className="size-7 animate-spin text-subtle" />
                    </div>
                )}
            </div>
        </div>
    );
};

BrowsePreviewPanel.displayName = BROWSE_PREVIEW_PANEL_NAME;
