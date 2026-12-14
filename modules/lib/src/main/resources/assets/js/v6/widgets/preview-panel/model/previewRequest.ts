import { type Extension } from '@enonic/lib-admin-ui/extension/Extension';
import { type PreviewActionHelper } from '../../../../app/action/PreviewActionHelper';
import { type ContentSummary } from '../../../../app/content/ContentSummary';
import { type RenderingMode } from '../../../../app/rendering/RenderingMode';
import { type PreviewRequest } from './previewResolution.types';

export type PreviewRequestParams = {
    summary: ContentSummary;
    // Probed in order; the automatic mode gives every extension that takes part in it.
    extensions: Extension[];
    auto: boolean;
    mode: RenderingMode;
    showFrame: boolean;
    helper: PreviewActionHelper;
};

export function buildPreviewRequest({
    summary,
    extensions,
    auto,
    mode,
    showFrame,
    helper,
}: PreviewRequestParams): Omit<PreviewRequest, 'id'> {
    const candidates = extensions.map((candidate) => ({
        extension: candidate,
        url: `${helper.getUrl(summary, candidate, mode)}&auto=${auto}`,
    }));

    return { candidates, auto, showFrame };
}

export function getPreviewRenderKey(summary?: ContentSummary, extension?: Extension): string {
    return `${summary?.getId() ?? ''}:${extension?.getDescriptorKey().toString() ?? ''}`;
}
