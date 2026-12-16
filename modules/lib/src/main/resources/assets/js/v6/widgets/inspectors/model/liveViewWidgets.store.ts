import { type Extension } from '@enonic/lib-admin-ui/extension/Extension';
import { type ContentType } from '../../../../app/inputtype/schema/ContentType';
import { computed, map } from 'nanostores';
import { fetchExtensions } from '../../../entities/extension';
import { $contentType } from '../../../pages/wizard/model/wizardContent.store';

export const WIDGET_AUTO_DESCRIPTOR = 'preview-automatic';

type WidgetsStore = {
    widgets: Extension[];
    activeWidgetId: string | undefined;
};

export const $liveViewWidgets = map<WidgetsStore>({
    widgets: [],
    activeWidgetId: undefined,
});

export const $activeWidget = computed($liveViewWidgets, (store) => {
    return store.widgets.find((w) => getWidgetKey(w) === store.activeWidgetId);
});

export const $autoModeWidgets = computed($liveViewWidgets, (store) => {
    return store.widgets.filter(
        (item) =>
            item.getDescriptorKey().getName() !== WIDGET_AUTO_DESCRIPTOR &&
            item.getConfig().getProperty('auto') === 'true',
    );
});

// The automatic extension has no preview of its own: every extension of the automatic mode is asked instead.
export function getPreviewCandidates(extension: Extension): { auto: boolean; extensions: Extension[] } {
    const auto = extension.getDescriptorKey().getName() === WIDGET_AUTO_DESCRIPTOR;

    return { auto, extensions: auto ? $autoModeWidgets.get() : [extension] };
}

export const $isLiveViewImageEditorActive = computed([$activeWidget, $contentType], isLiveViewImageEditorWidget);

export function isLiveViewImageEditorWidget(widget: Extension | undefined, contentType: ContentType | null): boolean {
    return (
        widget?.getDescriptorKey().getName() === WIDGET_AUTO_DESCRIPTOR &&
        contentType?.getContentTypeName().isImage() === true
    );
}

export function setActiveWidget(widget: Extension | undefined): void {
    const existsInStore = $liveViewWidgets.get().widgets.some((p) => getWidgetKey(p) === getWidgetKey(widget));
    if (!existsInStore) return;
    $liveViewWidgets.setKey('activeWidgetId', getWidgetKey(widget));
}

//
// * Utilities
//

function getWidgetKey(widget: Extension | undefined): string | undefined {
    return widget?.getDescriptorKey().toString();
}

//
// * Internal
//

const WIDGET_INTERFACE = 'contentstudio.liveview';

async function loadWidgets(): Promise<void> {
    try {
        const result = await fetchExtensions(WIDGET_INTERFACE);

        if (result.isErr()) {
            console.error(result.error);
            return;
        }

        $liveViewWidgets.setKey('widgets', sortWidgets(result.value));

        updateActiveWidget();
    } catch (error) {
        console.error(error);
    }
}

function updateActiveWidget(): void {
    if ($activeWidget.get()) return;

    const { widgets } = $liveViewWidgets.get();

    setActiveWidget(widgets[0]);
}

function sortWidgets(widgets: Extension[]): Extension[] {
    return widgets.sort((a, b) => {
        const orderA = a.getConfig().getProperty('order');
        const orderB = b.getConfig().getProperty('order');
        return (parseInt(orderA) ?? Number.MAX_SAFE_INTEGER) - (parseInt(orderB) ?? Number.MAX_SAFE_INTEGER);
    });
}

//
// * Initialization
//

void loadWidgets();
