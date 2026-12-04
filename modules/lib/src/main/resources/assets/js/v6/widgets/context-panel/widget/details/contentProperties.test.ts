import { describe, expect, it, vi } from 'vitest';
import type { ContentSummary } from '../../../../../app/content/ContentSummary';

vi.mock('../../../../shared/i18n', () => ({
    i18n: (key: string, ...args: unknown[]) => `#${key}#${args.length > 0 ? `(${args.join('|')})` : ''}`,
}));

import {
    createContentInfoProperties,
    createContentScheduleProperties,
    getContentPrincipalKeys,
} from './contentProperties';

type Fields = {
    localName?: string;
    language?: string;
    creator?: string;
    modifier?: string;
    owner?: string;
    created?: Date;
    modified?: Date;
    firstPublished?: Date;
    from?: Date;
    to?: Date;
};

const toKey = (value?: string): { toString(): string } | undefined => (value ? { toString: () => value } : undefined);

const createContent = (fields: Fields): ContentSummary =>
    ({
        getId: () => 'id-1',
        getType: () => ({
            getLocalName: () => fields.localName,
            toString: () => 'com.app:article',
            getApplicationKey: () => ({ getName: () => 'com.app' }),
        }),
        getLanguage: () => fields.language,
        getCreator: () => toKey(fields.creator),
        getModifier: () => toKey(fields.modifier),
        getOwner: () => toKey(fields.owner),
        getCreatedTime: () => fields.created,
        getModifiedTime: () => fields.modified,
        getPublishFirstTime: () => fields.firstPublished,
        getPublishFromTime: () => fields.from,
        getPublishToTime: () => fields.to,
    }) as unknown as ContentSummary;

const NAMES = new Map([
    ['user:system:a', 'Name of user:system:a'],
    ['user:system:b', 'Name of user:system:b'],
    ['user:system:noname', ''],
]);

const rows = (properties: { label: string; value: string; title?: string }[]): (string | undefined)[][] =>
    properties.map(({ label, value, title }) => [label, value, title]);

// The expected rows were recorded from the legacy ExtensionBasePropertiesItemViewHelper and
// ExtensionOnlinePropertiesItemViewHelper before they were removed.
describe('createContentInfoProperties', () => {
    it('should list every property of a content that has them all', () => {
        const content = createContent({
            localName: 'article',
            language: 'no',
            creator: 'user:system:a',
            modifier: 'user:system:b',
            owner: 'user:system:a',
            created: new Date('2026-01-02T03:04:05'),
            modified: new Date('2026-02-03T14:05:06'),
            firstPublished: new Date('2026-03-04T05:06:07'),
        });

        expect(rows(createContentInfoProperties(content, NAMES))).toEqual([
            ['#field.id#', 'id-1', undefined],
            ['#field.type#', 'article', undefined],
            ['#field.app#', 'com.app', undefined],
            ['#field.created#', '#text.by#(2026-01-02 03:04:05|Name of user:system:a)', undefined],
            ['#field.modified#', '#text.by#(2026-02-03 14:05:06|Name of user:system:b)', undefined],
            ['#field.firstPublished#', '2026-03-04 05:06:07', undefined],
            ['#field.lang#', 'no', undefined],
            ['#field.owner#', 'Name of user:system:a', 'user:system:a'],
        ]);
    });

    it('should fall back to the full type name and leave out what is not set', () => {
        expect(rows(createContentInfoProperties(createContent({ localName: '' }), NAMES))).toEqual([
            ['#field.id#', 'id-1', undefined],
            ['#field.type#', 'com.app:article', undefined],
            ['#field.app#', 'com.app', undefined],
        ]);
    });

    it('should show the key of a principal without a name, and an empty owner', () => {
        const content = createContent({
            localName: 'article',
            creator: 'user:system:gone',
            modifier: 'user:system:noname',
            owner: 'user:system:gone',
            created: new Date('2026-01-02T03:04:05'),
            modified: new Date('2026-02-03T14:05:06'),
        });

        expect(rows(createContentInfoProperties(content, NAMES))).toEqual([
            ['#field.id#', 'id-1', undefined],
            ['#field.type#', 'article', undefined],
            ['#field.app#', 'com.app', undefined],
            ['#field.created#', '#text.by#(2026-01-02 03:04:05|user:system:gone)', undefined],
            ['#field.modified#', '#text.by#(2026-02-03 14:05:06|user:system:noname)', undefined],
            ['#field.owner#', '', ''],
        ]);
    });

    it('should leave out a date that has no principal', () => {
        const content = createContent({
            localName: 'article',
            created: new Date('2026-01-02T03:04:05'),
            modified: new Date('2026-02-03T14:05:06'),
            modifier: 'user:system:b',
        });

        expect(rows(createContentInfoProperties(content, NAMES)).map(([label]) => label)).toEqual([
            '#field.id#',
            '#field.type#',
            '#field.app#',
            '#field.modified#',
        ]);
    });

    it('should give every property a stable id', () => {
        const content = createContent({ localName: 'article', language: 'no', owner: 'user:system:a' });

        expect(createContentInfoProperties(content, NAMES).map(({ id }) => id)).toEqual([
            'id',
            'type',
            'app',
            'lang',
            'owner',
        ]);
    });
});

describe('createContentScheduleProperties', () => {
    it('should list the dates that are set', () => {
        const both = createContent({ from: new Date('2026-03-04T05:06:07'), to: new Date('2026-04-05T06:07:08') });
        const onlyFrom = createContent({ from: new Date('2026-03-04T05:06:07') });

        expect(rows(createContentScheduleProperties(both))).toEqual([
            ['#field.onlineFrom#', '2026-03-04 05:06:07', undefined],
            ['#field.onlineTo#', '2026-04-05 06:07:08', undefined],
        ]);
        expect(rows(createContentScheduleProperties(onlyFrom))).toEqual([
            ['#field.onlineFrom#', '2026-03-04 05:06:07', undefined],
        ]);
        expect(createContentScheduleProperties(createContent({}))).toEqual([]);
    });
});

describe('getContentPrincipalKeys', () => {
    it('should return each principal of the content once', () => {
        const content = createContent({ creator: 'user:system:a', modifier: 'user:system:b', owner: 'user:system:a' });

        expect(getContentPrincipalKeys(content)).toEqual(['user:system:a', 'user:system:b']);
        expect(getContentPrincipalKeys(createContent({}))).toEqual([]);
    });
});
