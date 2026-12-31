# @enonic-types/contentstudio

TypeScript types for the contracts that Content Studio defines for app extensions.

Content Studio calls these extensions from the browser, and the app implements the other side in its controllers. XP only routes the request, so the request and response shapes belong to Content Studio and are versioned with it.

## Install

```sh
npm install --save-dev @enonic-types/contentstudio @enonic-types/core
```

## CustomSelector

An extension that implements the `contentstudio.customselector` interface:

```ts
import type {Request, Response} from '@enonic-types/core';
import type {CustomSelectorParams, CustomSelectorResponseBody} from '@enonic-types/contentstudio';

type Params = CustomSelectorParams & {region?: string}; // `params` from the input config

export const get = (request: Request<{params: Params}>): Response<{body: CustomSelectorResponseBody}> => {
    const {ids, query, start = '0', count = '10', contentId} = request.params;
    // ...
    return {
        body: {total: 1, count: 1, hits: [{id: 'no', displayName: 'Norway'}]},
    };
};
```

Do not name `params` in the input config `ids`, `query`, `start`, `count`, `contentId`, `repository` or `branch`. Content Studio sends its own values under these names, so the controller would get a `string[]` or lose the config value.

`CustomSelectorServiceParams` types the deprecated `service` config, which gets no `contentId`, `repository` or `branch`.
