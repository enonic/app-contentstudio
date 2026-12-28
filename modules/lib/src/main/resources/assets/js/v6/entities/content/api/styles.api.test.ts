import { afterEach, beforeEach, describe, expect, it, type Mock } from 'vitest';
import { AppError } from '@enonic/ui-utils';
import { Styles } from '../../../../app/inputtype/ui/text/styles/Styles';
import { $config } from '../../../shared/config/config.store';
import { errorResponse, jsonResponse, restoreFetch, stubFetch } from '../../../shared/lib/test/fetch.test.utils';
import { setActiveProjectResolver } from '../../../shared/lib/url/cms';
import { clearStylesCache, fetchStyles } from './styles.api';

// ! Styles.INSTANCES is a page-lifetime singleton cleared only as a whole,
// so every test uses a unique contentId to stay independent.

let mockFetch: Mock;

beforeEach(() => {
    mockFetch = stubFetch();
    setActiveProjectResolver(() => 'test-project');
    $config.setKey('services', { ...$config.get().services, stylesUrl: '/admin/site/service/styles' });
});

afterEach(() => {
    restoreFetch();
    setActiveProjectResolver(() => undefined);
});

const stylesResponse = (css: string[] = [], styles: object[] = []): Response => jsonResponse({ css, styles });

describe('fetchStyles', () => {
    it('should GET the styles service url with the contentId and active project', async () => {
        mockFetch.mockImplementation(() => Promise.resolve(stylesResponse()));

        const result = await fetchStyles('styles-url-1');

        expect(result.isOk()).toBe(true);
        expect(mockFetch).toHaveBeenCalledTimes(1);
        const [url] = mockFetch.mock.calls[0];
        expect(url).toBe('/admin/site/service/styles?contentId=styles-url-1&project=test-project');
    });

    it('should send an explicit project name when given', async () => {
        mockFetch.mockImplementation(() => Promise.resolve(stylesResponse()));

        await fetchStyles('styles-url-2', 'other-project');

        const [url] = mockFetch.mock.calls[0];
        expect(url).toBe('/admin/site/service/styles?contentId=styles-url-2&project=other-project');
    });

    it('should parse the response and register the styles singleton for the content', async () => {
        mockFetch.mockImplementation(() =>
            Promise.resolve(stylesResponse(['a.css', 'b.css'], [{ element: 'image', name: 's1', label: 'Style 1' }])),
        );

        const result = await fetchStyles('styles-reg-1');

        expect(result.isOk()).toBe(true);
        expect(result._unsafeUnwrap()).toBeInstanceOf(Styles);
        expect(Styles.getCssPaths('styles-reg-1')).toEqual(['a.css', 'b.css']);
    });

    it('should short-circuit to the registered instance on repeat calls', async () => {
        mockFetch.mockImplementation(() => Promise.resolve(stylesResponse(['c.css'])));

        const first = await fetchStyles('styles-cache-1');
        mockFetch.mockClear();
        const second = await fetchStyles('styles-cache-1');

        expect(mockFetch).not.toHaveBeenCalled();
        expect(second.isOk()).toBe(true);
        expect(second._unsafeUnwrap()).toBe(first._unsafeUnwrap());
    });

    it('should dedupe concurrent requests for the same content', async () => {
        mockFetch.mockImplementation(() => Promise.resolve(stylesResponse(['d.css'])));

        const [first, second] = await Promise.all([fetchStyles('styles-flight-1'), fetchStyles('styles-flight-1')]);

        expect(mockFetch).toHaveBeenCalledTimes(1);
        expect(first.isOk()).toBe(true);
        expect(second.isOk()).toBe(true);
    });

    it('should surface an AppError on failure and retry on the next call', async () => {
        mockFetch.mockImplementation(() => Promise.resolve(errorResponse(500, 'Server Error')));

        const failed = await fetchStyles('styles-err-1');

        expect(failed.isErr()).toBe(true);
        expect(failed._unsafeUnwrapErr()).toBeInstanceOf(AppError);

        mockFetch.mockImplementation(() => Promise.resolve(stylesResponse(['e.css'])));

        const retried = await fetchStyles('styles-err-1');

        expect(mockFetch).toHaveBeenCalledTimes(2);
        expect(retried.isOk()).toBe(true);
        expect(Styles.getCssPaths('styles-err-1')).toEqual(['e.css']);
    });
});

describe('clearStylesCache', () => {
    it('should make the next call fetch anew', async () => {
        mockFetch.mockImplementation(() => Promise.resolve(stylesResponse(['f.css'])));
        await fetchStyles('styles-clear-1');

        clearStylesCache();
        mockFetch.mockImplementation(() => Promise.resolve(stylesResponse(['g.css'])));
        const refetched = await fetchStyles('styles-clear-1');

        expect(mockFetch).toHaveBeenCalledTimes(2);
        expect(Styles.getCssPaths('styles-clear-1')).toEqual(['g.css']);
        expect(refetched._unsafeUnwrap()).toBe(Styles.getInstance('styles-clear-1'));
    });

    it('should not cache a fetch that was started before the clear', async () => {
        let respond: (response: Response) => void = () => undefined;
        mockFetch.mockImplementationOnce(() => new Promise<Response>((resolve) => (respond = resolve)));

        const pending = fetchStyles('styles-clear-2');
        clearStylesCache();
        respond(stylesResponse(['old.css']));
        const stale = await pending;

        expect(stale.isOk()).toBe(true);
        expect(Styles.getInstance('styles-clear-2')).toBeUndefined();

        mockFetch.mockImplementation(() => Promise.resolve(stylesResponse(['new.css'])));
        await fetchStyles('styles-clear-2');

        expect(mockFetch).toHaveBeenCalledTimes(2);
        expect(Styles.getCssPaths('styles-clear-2')).toEqual(['new.css']);
    });

    it('should not join a request that was started before the clear', async () => {
        let respond: (response: Response) => void = () => undefined;
        mockFetch.mockImplementationOnce(() => new Promise<Response>((resolve) => (respond = resolve)));
        const pending = fetchStyles('styles-clear-3');

        clearStylesCache();
        mockFetch.mockImplementation(() => Promise.resolve(stylesResponse(['fresh.css'])));
        const fresh = fetchStyles('styles-clear-3');
        respond(stylesResponse(['stale.css']));

        expect(fresh).not.toBe(pending);
        await Promise.all([pending, fresh]);
        expect(mockFetch).toHaveBeenCalledTimes(2);
    });

    it('should keep the fresh styles when a fetch started before the clear settles later', async () => {
        let respondStale: (response: Response) => void = () => undefined;
        mockFetch.mockImplementationOnce(() => new Promise<Response>((resolve) => (respondStale = resolve)));
        const pending = fetchStyles('styles-clear-4');

        clearStylesCache();
        mockFetch.mockImplementation(() => Promise.resolve(stylesResponse(['fresh.css'])));
        const fresh = await fetchStyles('styles-clear-4');

        respondStale(stylesResponse(['stale.css']));
        await pending;

        expect(Styles.getInstance('styles-clear-4')).toBe(fresh._unsafeUnwrap());
        expect(Styles.getCssPaths('styles-clear-4')).toEqual(['fresh.css']);
    });

    it('should keep deduping onto the fresh request when a fetch started before the clear settles first', async () => {
        let respondStale: (response: Response) => void = () => undefined;
        let respondFresh: (response: Response) => void = () => undefined;
        mockFetch.mockImplementationOnce(() => new Promise<Response>((resolve) => (respondStale = resolve)));
        const pending = fetchStyles('styles-clear-5');

        clearStylesCache();
        mockFetch.mockImplementationOnce(() => new Promise<Response>((resolve) => (respondFresh = resolve)));
        const fresh = fetchStyles('styles-clear-5');

        respondStale(stylesResponse(['stale.css']));
        await pending;

        expect(fetchStyles('styles-clear-5')).toBe(fresh);
        respondFresh(stylesResponse(['fresh.css']));
        await fresh;
        expect(mockFetch).toHaveBeenCalledTimes(2);
    });
});
