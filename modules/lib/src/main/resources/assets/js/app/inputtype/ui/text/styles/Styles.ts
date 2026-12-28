import { Style } from './Style';
import { type StyleJson, type StylesJson } from './StylesDescriptor';

export class Styles {
    private static INSTANCES: Record<string, Styles> = {};

    // Bumped by every clear, so a fetch started before the clear can tell its result is stale.
    private static generation = 0;

    // oxlint-disable-next-line no-unused-private-class-members -- read through Styles.INSTANCES
    private css: string[];
    // oxlint-disable-next-line no-unused-private-class-members -- read through Styles.INSTANCES
    private styles: Style[];

    constructor(contentId: string, json: StylesJson) {
        this.css = json.css;
        this.styles = (json.styles || []).map((styleJson: StyleJson) => new Style(styleJson));
    }

    public static getInstance(contentId: string): Styles {
        return Styles.INSTANCES[contentId];
    }

    public static clear(): void {
        Styles.INSTANCES = {};
        Styles.generation += 1;
    }

    public static getGeneration(): number {
        return Styles.generation;
    }

    /**
     * Registers the styles for the content unless the cache was cleared after
     * `generation` was read: a stale result is returned to its caller but never
     * cached, and never displaces what a later fetch has registered.
     */
    public static register(contentId: string, styles: Styles, generation: number): Styles {
        if (generation === Styles.generation) {
            Styles.INSTANCES[contentId] = styles;
        }
        return styles;
    }

    public static getCssPaths(contentId: string): string[] {
        if (!Styles.INSTANCES[contentId]) {
            return [];
        }
        return Styles.INSTANCES[contentId].css || [];
    }

    public static getAll(contentId: string): Style[] {
        if (!Styles.INSTANCES[contentId]) {
            return [];
        }
        return Styles.INSTANCES[contentId].styles;
    }

    public static getForImage(contentId: string): Style[] {
        if (!Styles.INSTANCES[contentId]) {
            return [];
        }
        return Styles.INSTANCES[contentId].styles.filter((style) => style.isForImage());
    }

    public static getForImageAsString(contentId: string): string[] {
        if (!Styles.INSTANCES[contentId]) {
            return [];
        }
        return Styles.INSTANCES[contentId].styles.filter((style) => style.isForImage()).map((style) => style.getName());
    }
}
