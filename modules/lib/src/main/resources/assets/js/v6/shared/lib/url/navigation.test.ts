import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { $config } from '../../config/config.store';
import { setActiveProjectResolver } from './cms';
import {
    getEditContentUrl,
    getInboundReferencesUrl,
    getNewContentUrl,
    openEditContentTab,
    openNewContentTab,
} from './navigation';

const mockShowWarning = vi.fn();

vi.mock('../../notifications', () => ({
    notifyWarning: (...args: unknown[]) => mockShowWarning(...args),
}));

vi.mock('../../i18n', () => ({
    i18n: (key: string) => key,
}));

beforeEach(() => {
    setActiveProjectResolver(() => 'my-project');
    $config.setKey('toolUri', '/admin/tool');
});

afterEach(() => {
    setActiveProjectResolver(() => undefined);
    mockShowWarning.mockReset();
    vi.restoreAllMocks();
});

describe('getEditContentUrl', () => {
    it('should build the edit url using the active project', () => {
        expect(getEditContentUrl('abc')).toBe('/admin/tool/my-project/edit/abc');
    });

    it('should use the explicit project override when provided', () => {
        expect(getEditContentUrl('abc', 'other-project')).toBe('/admin/tool/other-project/edit/abc');
    });

    it('should append the display-as-new flag when asked', () => {
        expect(getEditContentUrl('c-1', 'other', true)).toBe('/admin/tool/other/edit/c-1?displayAsNew=true');
    });

    it('should fall back to an empty project segment when none is active', () => {
        setActiveProjectResolver(() => undefined);
        expect(getEditContentUrl('abc')).toBe('/admin/tool//edit/abc');
    });
});

describe('getNewContentUrl', () => {
    it('should build the new content url in the root of the active project', () => {
        expect(getNewContentUrl('base:folder')).toBe('/admin/tool/my-project/new/base:folder');
    });

    it('should append the parent and use the explicit project', () => {
        expect(getNewContentUrl('base:folder', 'parent-1', 'other')).toBe('/admin/tool/other/new/base:folder/parent-1');
    });
});

describe('getInboundReferencesUrl', () => {
    it('should build the inbound hash url using the active project', () => {
        expect(getInboundReferencesUrl({ contentId: 'c1', branch: 'draft' })).toBe(
            '/admin/tool#/my-project/inbound/draft/c1',
        );
    });

    it('should use the explicit project override when provided', () => {
        expect(getInboundReferencesUrl({ contentId: 'c1', branch: 'master', project: 'p2' })).toBe(
            '/admin/tool#/p2/inbound/master/c1',
        );
    });

    it('should append the content type when provided', () => {
        expect(
            getInboundReferencesUrl({
                contentId: 'c1',
                branch: 'draft',
                project: 'p2',
                contentType: 'portal:fragment',
            }),
        ).toBe('/admin/tool#/p2/inbound/draft/c1/portal:fragment');
    });
});

describe('openEditContentTab', () => {
    it('should open a new tab with the edit url and not warn when the popup opens', () => {
        const fakeWindow = { focus: vi.fn(), closed: false, name: '' } as unknown as Window;
        const openSpy = vi.spyOn(window, 'open').mockReturnValue(fakeWindow);

        openEditContentTab('frag-1');

        expect(openSpy).toHaveBeenCalledWith('/admin/tool/my-project/edit/frag-1');
        expect(mockShowWarning).not.toHaveBeenCalled();
    });

    it('should warn via the message bus when the popup is blocked', () => {
        vi.spyOn(window, 'open').mockReturnValue(null);

        openEditContentTab('frag-2');

        expect(mockShowWarning).toHaveBeenCalledWith('notify.popupBlocker.admin', { autoHide: false });
    });

    it('should open the tab in the given project, as new, and name it after that project', () => {
        const fakeWindow = { focus: vi.fn(), closed: false, name: 'edit:other:c-9' } as unknown as Window;
        const openSpy = vi.spyOn(window, 'open').mockReturnValue(fakeWindow);

        openEditContentTab('c-9', { project: 'other', displayAsNew: true });
        openEditContentTab('c-9', { project: 'other' });

        expect(openSpy).toHaveBeenCalledTimes(1);
        expect(openSpy).toHaveBeenCalledWith('/admin/tool/other/edit/c-9?displayAsNew=true');
        expect(fakeWindow.focus).toHaveBeenCalled();
    });

    it('should focus the already-open tab instead of opening a duplicate', () => {
        // The wizard tab names itself after loading; the registry matches on it.
        const fakeWindow = { focus: vi.fn(), closed: false, name: 'edit:my-project:frag-3' } as unknown as Window;
        const openSpy = vi.spyOn(window, 'open').mockReturnValue(fakeWindow);

        openEditContentTab('frag-3');
        openEditContentTab('frag-3');

        expect(openSpy).toHaveBeenCalledTimes(1);
        expect(fakeWindow.focus).toHaveBeenCalled();
    });
});

describe('openNewContentTab', () => {
    it('should open a new tab with the new content url and not warn when the popup opens', () => {
        const fakeWindow = { focus: vi.fn(), closed: false, name: '' } as unknown as Window;
        const openSpy = vi.spyOn(window, 'open').mockReturnValue(fakeWindow);

        openNewContentTab('base:folder', { parentId: 'parent-1' });

        expect(openSpy).toHaveBeenCalledWith('/admin/tool/my-project/new/base:folder/parent-1');
        expect(mockShowWarning).not.toHaveBeenCalled();
    });

    it('should warn when the popup is blocked', () => {
        vi.spyOn(window, 'open').mockReturnValue(null);

        openNewContentTab('base:folder');

        expect(mockShowWarning).toHaveBeenCalledWith('notify.popupBlocker.admin', { autoHide: false });
    });
});
