import Q from 'q';
import { Path } from '@enonic/lib-admin-ui/rest/Path';
import { type JsonResponse } from '@enonic/lib-admin-ui/rest/JsonResponse';
import { type StyleJson } from './StylesDescriptor';
import { Styles } from './Styles';
import { ResourceRequest } from '@enonic/lib-admin-ui/rest/ResourceRequest';
import { CONFIG } from '@enonic/lib-admin-ui/util/Config';
import { getActiveProjectName } from '../../../../../v6/entities/project/activeProject.store';

export interface GetStylesResponse {
    css: string[];
    styles: StyleJson[];
}

export class StylesRequest extends ResourceRequest<Styles> {
    private static requests: Record<string, Q.Promise<Styles>> = {};

    private contentId: string;

    constructor(contentId: string) {
        super();

        this.contentId = contentId;
    }

    static fetchStyles(contentId: string): Q.Promise<Styles> {
        const deferred = Q.defer<Styles>();

        if (Styles.getInstance(contentId)) {
            deferred.resolve(Styles.getInstance(contentId));

            return deferred.promise;
        }

        new StylesRequest(contentId).sendAndParse().then((styles: Styles) => deferred.resolve(styles));

        return deferred.promise;
    }

    getRequestPath(): Path {
        return Path.fromString(CONFIG.getString('services.stylesUrl'));
    }

    getParams(): object {
        return {
            contentId: this.contentId,
            project: getActiveProjectName(),
        };
    }

    sendAndParse(): Q.Promise<Styles> {
        if (StylesRequest.requests[this.contentId] != null) {
            // Avoid sending multiple requests for the same contentId,
            // for example when there are several HTML Area inputs on the same page
            return StylesRequest.requests[this.contentId];
        }

        if (Styles.getInstance(this.contentId)) {
            // If styles are already fetched for this contentId,
            // return them without sending a new request
            const deferred = Q.defer<Styles>();
            deferred.resolve(Styles.getInstance(this.contentId));

            return deferred.promise;
        }

        const generation = Styles.getGeneration();
        // Captured so that completion after `clearPending` does not evict a replacement request from the new table.
        const requests = StylesRequest.requests;
        requests[this.contentId] = this.send().then((response: JsonResponse<GetStylesResponse>) => {
            delete requests[this.contentId];
            return this.fromJson(this.contentId, response.getResult(), generation);
        });

        return requests[this.contentId];
    }

    /**
     * Forgets the pending requests, so a later call fetches anew instead of
     * joining a request started before the styles changed.
     */
    static clearPending(): void {
        StylesRequest.requests = {};
    }

    private fromJson(contentId: string, json: GetStylesResponse, generation: number): Styles {
        return Styles.register(contentId, new Styles(contentId, json), generation);
    }
}
