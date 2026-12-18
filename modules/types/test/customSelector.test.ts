import type { Controller, Request, Response } from '@enonic-types/core';
import type {
    CustomSelectorHit,
    CustomSelectorParams,
    CustomSelectorQueryParams,
    CustomSelectorResponseBody,
    CustomSelectorServiceParams,
} from '../index';

type Equals<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;
declare function expectType<T>(value: T): void;
declare function expectTrue<T extends true>(): void;

// Extension handler, with a param from the input config
type CountrySelectorParams = CustomSelectorParams & { region?: string };

const countrySelector = {
    get: (request: Request<{ params: CountrySelectorParams }>): Response<{ body: CustomSelectorResponseBody }> => {
        expectType<string>(request.params.contentId);
        expectType<string>(request.params.repository);
        expectType<string | undefined>(request.params.query);
        expectType<string | undefined>(request.params.region);
        return {
            body: {
                total: 1,
                count: 1,
                hits: [{ id: 'no', displayName: 'Norway', icon: { data: '<svg/>' } }],
            },
        };
    },
};
expectType<Controller<Request<{ params: CountrySelectorParams }>>>(countrySelector);

// Resolving selected options sends only ids
expectType<CustomSelectorParams>({ contentId: '1', repository: 'com.enonic.cms.default', branch: 'draft', ids: '1,2' });

// Context params are always sent to an extension
// @ts-expect-error contentId, repository and branch are required
expectType<CustomSelectorParams>({ start: '0', count: '10' });

// Request params arrive as strings
// @ts-expect-error start is a string
expectType<CustomSelectorQueryParams>({ start: 0 });

// Deprecated service handler gets no context params
expectTrue<Equals<CustomSelectorServiceParams, CustomSelectorQueryParams>>();
const legacyService = {
    get: (
        _request: Request<{ params: CustomSelectorServiceParams }>,
    ): Response<{ body: CustomSelectorResponseBody }> => ({
        body: { total: 0, count: 0, hits: [] },
    }),
};
expectType<Controller<Request<{ params: CustomSelectorServiceParams }>>>(legacyService);

expectType<CustomSelectorHit>({
    id: '2',
    displayName: 'Second',
    description: 'With an icon URL',
    iconUrl: 'https://example.com/icon.png',
});

// @ts-expect-error displayName is required
expectType<CustomSelectorHit>({ id: '3' });

// @ts-expect-error every hit needs a displayName
expectType<CustomSelectorResponseBody>({ total: 1, count: 1, hits: [{ id: '1' }] });
