import type { Controller, Request, Response } from '@enonic-types/core';
import type {
    CustomSelectorContextParams,
    CustomSelectorHit,
    CustomSelectorParams,
    CustomSelectorQueryParams,
    CustomSelectorResponseBody,
    CustomSelectorServiceParams,
} from '../index';

type Equals<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;
declare function expectType<T>(value: T): void;
declare function expectTrue<T extends true>(): void;

// Each `@ts-expect-error` below removes or retypes exactly one field, so it fails only on that field.

//
// * Handlers
//

type CountrySelectorParams = CustomSelectorParams & { region?: string };

const countrySelector = {
    get: (request: Request<{ params: CountrySelectorParams }>): Response<{ body: CustomSelectorResponseBody }> => {
        expectType<string>(request.params.contentId);
        expectType<string | undefined>(request.params.region);
        return { body: { total: 1, count: 1, hits: [{ id: 'no', displayName: 'Norway' }] } };
    },
};
expectType<Controller<Request<{ params: CountrySelectorParams }>>>(countrySelector);

const legacyService = {
    get: (
        _request: Request<{ params: CustomSelectorServiceParams }>,
    ): Response<{ body: CustomSelectorResponseBody }> => ({ body: { total: 0, count: 0, hits: [] } }),
};
expectType<Controller<Request<{ params: CustomSelectorServiceParams }>>>(legacyService);

//
// * Query params: all optional strings
//

expectType<CustomSelectorQueryParams>({});
expectType<CustomSelectorQueryParams>({ ids: '1,2', query: 'nor', start: '0', count: '10' });
// @ts-expect-error ids is a string
expectType<CustomSelectorQueryParams>({ ids: 1 });
// @ts-expect-error query is a string
expectType<CustomSelectorQueryParams>({ query: 1 });
// @ts-expect-error start is a string
expectType<CustomSelectorQueryParams>({ start: 0 });
// @ts-expect-error count is a string
expectType<CustomSelectorQueryParams>({ count: 10 });

expectTrue<Equals<CustomSelectorServiceParams, CustomSelectorQueryParams>>();

//
// * Context params: all required strings
//

const context = { contentId: '1', repository: 'com.enonic.cms.default', branch: 'draft' };
expectType<CustomSelectorContextParams>(context);
expectTrue<Equals<CustomSelectorParams, CustomSelectorQueryParams & CustomSelectorContextParams>>();

const { contentId: _contentId, ...withoutContentId } = context;
const { repository: _repository, ...withoutRepository } = context;
const { branch: _branch, ...withoutBranch } = context;
// @ts-expect-error contentId is required
expectType<CustomSelectorContextParams>(withoutContentId);
// @ts-expect-error repository is required
expectType<CustomSelectorContextParams>(withoutRepository);
// @ts-expect-error branch is required
expectType<CustomSelectorContextParams>(withoutBranch);
// @ts-expect-error contentId is a string
expectType<CustomSelectorContextParams>({ ...context, contentId: 1 });
// @ts-expect-error repository is a string
expectType<CustomSelectorContextParams>({ ...context, repository: 1 });
// @ts-expect-error branch is a string
expectType<CustomSelectorContextParams>({ ...context, branch: 1 });

//
// * Hit
//

const hit = { id: '1', displayName: 'Norway' };
expectType<CustomSelectorHit>(hit);
expectType<CustomSelectorHit>({
    ...hit,
    description: 'Kingdom',
    iconUrl: 'https://example.com/no.png',
    icon: { data: '<svg/>', type: 'image/svg+xml' },
});
expectType<CustomSelectorHit>({ ...hit, icon: { data: '<svg/>' } });

const { id: _id, ...withoutId } = hit;
const { displayName: _displayName, ...withoutDisplayName } = hit;
// @ts-expect-error id is required
expectType<CustomSelectorHit>(withoutId);
// @ts-expect-error displayName is required
expectType<CustomSelectorHit>(withoutDisplayName);
// @ts-expect-error id is a string
expectType<CustomSelectorHit>({ ...hit, id: 1 });
// @ts-expect-error displayName is a string
expectType<CustomSelectorHit>({ ...hit, displayName: 1 });
// @ts-expect-error description is a string
expectType<CustomSelectorHit>({ ...hit, description: 1 });
// @ts-expect-error iconUrl is a string
expectType<CustomSelectorHit>({ ...hit, iconUrl: 1 });
// @ts-expect-error icon.data is required
expectType<CustomSelectorHit>({ ...hit, icon: { type: 'image/svg+xml' } });
// @ts-expect-error icon.data is a string
expectType<CustomSelectorHit>({ ...hit, icon: { data: 1 } });
// @ts-expect-error icon.type is a string
expectType<CustomSelectorHit>({ ...hit, icon: { data: '<svg/>', type: 1 } });

//
// * Response body
//

const body = { total: 1, count: 1, hits: [hit] };
expectType<CustomSelectorResponseBody>(body);

const { total: _total, ...withoutTotal } = body;
const { count: _count, ...withoutCount } = body;
const { hits: _hits, ...withoutHits } = body;
// @ts-expect-error total is required
expectType<CustomSelectorResponseBody>(withoutTotal);
// @ts-expect-error count is required
expectType<CustomSelectorResponseBody>(withoutCount);
// @ts-expect-error hits is required
expectType<CustomSelectorResponseBody>(withoutHits);
// @ts-expect-error total is a number
expectType<CustomSelectorResponseBody>({ ...body, total: '1' });
// @ts-expect-error count is a number
expectType<CustomSelectorResponseBody>({ ...body, count: '1' });
// @ts-expect-error hits are CustomSelectorHit objects
expectType<CustomSelectorResponseBody>({ ...body, hits: ['1'] });
