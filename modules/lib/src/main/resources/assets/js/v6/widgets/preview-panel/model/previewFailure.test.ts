import { describe, expect, it } from 'vitest';
import { describePreviewFailure } from './previewFailure';
import { type FailedPreviewResult } from './previewResolution.types';

const base = { requestId: 1, showFrame: true, data: {}, hasControllers: false, hasPage: false };

const rejected = (status: number, messages?: string[]): FailedPreviewResult => ({
    ...base,
    data: { messages },
    kind: 'rejected',
    status,
});

describe('describePreviewFailure', () => {
    it('should report a failed preview for a request error', () => {
        expect(describePreviewFailure({ ...base, kind: 'error' })).toEqual({ kind: 'failed' });
    });

    it('should report an empty preview when no candidate was probed', () => {
        expect(describePreviewFailure(rejected(0))).toEqual({ kind: 'empty' });
    });

    it.each([404, 418])('should report a missing preview for status %i', (status) => {
        expect(describePreviewFailure(rejected(status))).toEqual({ kind: 'missing', messages: undefined });
    });

    it('should report a failed preview for any other status', () => {
        expect(describePreviewFailure(rejected(500))).toEqual({ kind: 'failed', messages: undefined });
    });

    it('should keep the messages of the extension', () => {
        expect(describePreviewFailure(rejected(404, ['No page']))).toEqual({ kind: 'missing', messages: ['No page'] });
    });

    it('should drop an empty list of messages', () => {
        expect(describePreviewFailure(rejected(500, []))).toEqual({ kind: 'failed', messages: undefined });
    });
});
