import { getActiveProjectName } from '../../../entities/project/activeProject.store';
import { $config } from '../../../shared/config/config.store';
import { i18n } from '../../../shared/i18n';
import { appendUrlParams } from '../../../shared/lib/url/params';
import { DialogPresetConfirmElement } from '../../../shared/ui/dialogs/DialogPreset';
import { type BucketSelection } from '../../shared/buckets/BucketSelection';
import { type ContentFilterInput, formatDateRangeStart, LAST_MODIFIED_AGGREGATION } from './contentFilterQuery';

const EXPORT_TYPE = 'csv';

export type ContentFilterExport = ContentFilterInput & {
    total: number;
};

function selectionToString({ name, buckets }: BucketSelection): string {
    if (name === LAST_MODIFIED_AGGREGATION) {
        return buckets.map(formatDateRangeStart).join();
    }

    return buckets.map((bucket) => bucket.key).join();
}

export function createContentFilterExportUrl({ text, selection, dependency }: ContentFilterExport): string {
    const params: Record<string, string> = {
        type: EXPORT_TYPE,
        project: getActiveProjectName(),
        searchText: text,
        constraintIds: '',
    };

    if (dependency) {
        params[dependency.isInbound ? 'inbound' : 'outbound'] = dependency.dependencyId;
    }

    selection
        .filter((current) => current.buckets.length > 0)
        .forEach((current) => {
            params[current.name] = selectionToString(current);
        });

    return appendUrlParams($config.get().services.exportServiceUrl, params);
}

const pad = (value: number): string => String(value).padStart(2, '0');

/** Local date and time as `YYYY-MM-DDTHH:mm:ss`. */
export function formatTimestamp(date: Date): string {
    const day = `${String(date.getFullYear()).padStart(4, '0')}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
    const time = `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;

    return `${day}T${time}`;
}

function download(url: string, fileName: string): void {
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', fileName);
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}

/** Asks to confirm, then downloads the search results as a CSV report. */
export function exportContentFilterResults(state: ContentFilterExport): void {
    const dialog = new DialogPresetConfirmElement({
        open: true,
        title: i18n('dialog.confirm.title'),
        description: i18n('dialog.confirm.export', state.total, i18n(`dialog.export.type.${EXPORT_TYPE}`)),
        onConfirm: () => {
            dialog.close();

            download(
                createContentFilterExportUrl(state),
                `${getActiveProjectName()}-${formatTimestamp(new Date())}.csv`,
            );
        },
        onCancel: () => dialog.close(),
    });

    dialog.open();
}
