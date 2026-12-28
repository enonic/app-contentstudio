import { okAsync, type ResultAsync } from 'neverthrow';
import { requestJson } from '@enonic/ui-utils/request';
import type { AppError } from '@enonic/ui-utils';
import { type StyleJson } from '../../../../app/inputtype/ui/text/styles/StylesDescriptor';
import { Styles } from '../../../../app/inputtype/ui/text/styles/Styles';
import { StylesRequest } from '../../../../app/inputtype/ui/text/styles/StylesRequest';
import { $config } from '../../../shared/config/config.store';
import { resolveActiveProjectName } from '../../../shared/lib/url/cms';

type GetStylesJson = {
    css: string[];
    styles: StyleJson[];
};

// In-flight requests keyed by contentId dedupe concurrent callers onto one fetch.
// The entry is cleared once the request settles (on success and failure alike),
// so a failed request can be retried and a successful one falls through to the
// permanent `Styles` singleton short-circuit on the next call.
const inFlight = new Map<string, ResultAsync<Styles, AppError>>();

function getStylesUrl(contentId: string, projectName?: string): string {
    const project = projectName ?? resolveActiveProjectName() ?? '';
    const params = new URLSearchParams({ contentId, project });
    return `${$config.get().services.stylesUrl}?${params.toString()}`;
}

/**
 * Fetch the CSS paths and image styles registered for a content, then register
 * the `Styles` singleton in `Styles.INSTANCES` — read synchronously afterwards
 * by the CKEditor config and the html-area image dialog.
 * Short-circuits to the cached singleton on repeat calls.
 * Used by: features/shared/form/input-types/html-area/useCKEditorConfig,
 * features/rich-text-inserts/ui/htmlarea-image/HtmlAreaImageDialogContext.
 */
export function fetchStyles(contentId: string, projectName?: string): ResultAsync<Styles, AppError> {
    const cached = Styles.getInstance(contentId);
    if (cached) {
        return okAsync(cached);
    }

    const pending = inFlight.get(contentId);
    if (pending) {
        return pending;
    }

    const generation = Styles.getGeneration();
    // A fetch started before a clear was already dropped from `inFlight` by the clear and must not
    // evict the fetch that replaced it, so only a fetch of the current generation settles its entry.
    const settle = (): void => {
        if (generation === Styles.getGeneration()) inFlight.delete(contentId);
    };
    const request = requestJson<GetStylesJson>(getStylesUrl(contentId, projectName))
        .map((json) => Styles.register(contentId, new Styles(contentId, json), generation))
        .andTee(settle)
        .orTee(settle);

    inFlight.set(contentId, request);

    return request;
}

/**
 * Forgets the styles of every content, pending fetches included, so the next
 * `fetchStyles` reads them anew and a fetch started before the clear is not
 * cached once it settles.
 * Used by: app/applicationCaches.service.
 */
export function clearStylesCache(): void {
    Styles.clear();
    inFlight.clear();
    StylesRequest.clearPending();
}
