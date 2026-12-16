import { type FailedPreviewResult } from './previewResolution.types';

const STATUS_NOT_FOUND = 404;
const STATUS_CANNOT_RENDER = 418;

export type PreviewFailure = {
    // `missing`: no extension can render the content. `empty`: nothing was asked.
    kind: 'failed' | 'missing' | 'empty';
    // Messages of the extension, when it sent any.
    messages?: string[];
};

export function describePreviewFailure(result: FailedPreviewResult): PreviewFailure {
    if (result.kind === 'error') return { kind: 'failed' };

    if (result.status <= 0) return { kind: 'empty' };

    const messages = result.data.messages?.length ? result.data.messages : undefined;
    const isMissing = result.status === STATUS_NOT_FOUND || result.status === STATUS_CANNOT_RENDER;

    return { kind: isMissing ? 'missing' : 'failed', messages };
}
