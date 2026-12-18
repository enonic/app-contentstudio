import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { type BucketSelection } from '../../shared/buckets/BucketSelection';

const mocks = vi.hoisted(() => ({ openConfirmDialog: vi.fn<() => Promise<boolean>>() }));

vi.mock('../../../entities/project/activeProject.store', () => ({ getActiveProjectName: () => 'my-project' }));
vi.mock('../../../shared/i18n', () => ({ i18n: (key: string, ...args: unknown[]) => [key, ...args].join(' ') }));
vi.mock('../../../shared/dialogs/confirmDialog.store', () => ({ openConfirmDialog: mocks.openConfirmDialog }));

import { $config } from '../../../shared/config/config.store';
import { createContentFilterExportUrl, exportContentFilterResults, formatTimestamp } from './contentFilterExport';

const select = (name: string, keys: string[]): BucketSelection => ({
    name,
    buckets: keys.map((key) => ({ key, docCount: 1 })),
});

const parse = (url: string): Record<string, string> => Object.fromEntries(new URL(url, 'http://host').searchParams);

describe('createContentFilterExportUrl', () => {
    const services = $config.get().services;

    beforeEach(() => {
        $config.setKey('services', { ...services, exportServiceUrl: '/admin/api/export' });
    });

    afterEach(() => {
        $config.setKey('services', services);
    });

    it('sends the project, the type and the text', () => {
        const url = createContentFilterExportUrl({ text: 'foo bar', selection: [], total: 3 });

        expect(url.startsWith('/admin/api/export?')).toBe(true);
        expect(parse(url)).toEqual({ type: 'csv', project: 'my-project', searchText: 'foo bar', constraintIds: '' });
    });

    it('sends the selected buckets by section and leaves out empty sections', () => {
        const lastModified: BucketSelection = {
            name: 'lastModified',
            buckets: [{ key: 'k', docCount: 1, from: '2026-01-02T03:04:05.000Z' }],
        };

        const url = createContentFilterExportUrl({
            text: '',
            selection: [select('owner', ['user:a', 'user:b']), select('lang', []), lastModified],
            total: 3,
        });

        expect(parse(url)).toEqual(
            expect.objectContaining({ owner: 'user:a,user:b', lastModified: '2026-01-02T03:04:05Z' }),
        );
        expect(parse(url)).not.toHaveProperty('lang');
    });

    it.each([
        [true, 'inbound'],
        [false, 'outbound'],
    ])('sends the dependency (inbound: %s) as %s', (isInbound, param) => {
        const url = createContentFilterExportUrl({
            text: '',
            selection: [],
            dependency: { isInbound, dependencyId: 'dep-1' },
            total: 3,
        });

        expect(parse(url)[param]).toBe('dep-1');
    });
});

describe('formatTimestamp', () => {
    it('formats the local date and time with padding', () => {
        expect(formatTimestamp(new Date(2026, 0, 2, 3, 4, 5))).toBe('2026-01-02T03:04:05');
    });
});

describe('exportContentFilterResults', () => {
    const services = $config.get().services;
    const state = { text: 'foo', selection: [], total: 3 };

    beforeEach(() => {
        $config.setKey('services', { ...services, exportServiceUrl: '/admin/api/export' });
        mocks.openConfirmDialog.mockReset();
    });

    afterEach(() => {
        $config.setKey('services', services);
        vi.restoreAllMocks();
    });

    it('asks to confirm the export of the found items', async () => {
        mocks.openConfirmDialog.mockResolvedValue(false);

        await exportContentFilterResults(state);

        expect(mocks.openConfirmDialog).toHaveBeenCalledExactlyOnceWith({
            title: 'dialog.confirm.title',
            description: 'dialog.confirm.export 3 dialog.export.type.csv',
        });
    });

    it('downloads the report only after the request is confirmed', async () => {
        const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
        let confirm: (confirmed: boolean) => void = () => undefined;
        mocks.openConfirmDialog.mockReturnValue(new Promise((resolve) => (confirm = resolve)));

        const exported = exportContentFilterResults(state);
        await Promise.resolve();
        expect(click).not.toHaveBeenCalled();

        confirm(true);
        await exported;

        expect(click).toHaveBeenCalledOnce();
    });

    it('does not download the report when the request is cancelled', async () => {
        const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
        mocks.openConfirmDialog.mockResolvedValue(false);

        await exportContentFilterResults(state);

        expect(click).not.toHaveBeenCalled();
    });
});
