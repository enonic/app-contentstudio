import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
    $isContextOpen,
    $isMobilePreviewOpen,
    setContextLayoutMetrics,
    setContextOpen,
    setMobilePreviewOpen,
} from '../../../shared/app-state/browsePanels.store';
import { start, stop } from './browseLayout.service';

const stores = vi.hoisted(() => ({}) as { $activeWidgetId: import('nanostores').WritableAtom<string | undefined> });

vi.mock('../../../widgets/context-panel/model/contextWidgets.store', async () => {
    const { atom } = await import('nanostores');
    stores.$activeWidgetId = atom<string | undefined>('details');

    return { $activeWidgetId: stores.$activeWidgetId };
});

function setWidth(width: number): void {
    setContextLayoutMetrics({ totalWidth: width, contextWidth: 360, windowWidth: width });
}

describe('browseLayout.service', () => {
    beforeEach(() => {
        setWidth(0);
        setContextOpen(false);
        setMobilePreviewOpen(false);
        stores.$activeWidgetId.set('details');
    });

    afterEach(() => {
        stop();
        setWidth(0);
    });

    it('opens the context panel on a wide screen once the layout is measured', () => {
        start();
        expect($isContextOpen.get()).toBe(false);

        setWidth(2400);

        expect($isContextOpen.get()).toBe(true);
    });

    it('does not open the context panel on a narrow screen', () => {
        start();

        setWidth(700);

        expect($isContextOpen.get()).toBe(false);
    });

    it('does not open the context panel without an active widget', () => {
        stores.$activeWidgetId.set(undefined);
        start();

        setWidth(2400);

        expect($isContextOpen.get()).toBe(false);
    });

    it('opens the context panel only once', () => {
        start();
        setWidth(2400);
        setContextOpen(false);

        setWidth(0);
        setWidth(2400);

        expect($isContextOpen.get()).toBe(false);
    });

    it('closes the mobile preview when the layout is no longer mobile', () => {
        setWidth(700);
        start();
        setMobilePreviewOpen(true);

        setWidth(2400);

        expect($isMobilePreviewOpen.get()).toBe(false);
    });

    it('keeps the mobile preview open while the layout stays mobile', () => {
        setWidth(700);
        start();
        setMobilePreviewOpen(true);

        setWidth(650);

        expect($isMobilePreviewOpen.get()).toBe(true);
    });
});
