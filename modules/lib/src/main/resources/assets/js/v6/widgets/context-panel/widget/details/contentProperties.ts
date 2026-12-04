import { type ContentSummary } from '../../../../../app/content/ContentSummary';
import { i18n } from '../../../../shared/i18n';
import { formatDateTimeWithSeconds } from '../../../../shared/lib/date/format';
import { type ContentProperty } from './ContentProperty';

/** Display names of principals by key; a principal that could not be resolved is missing. */
export type PrincipalNames = ReadonlyMap<string, string>;

/** The keys of the principals the info properties name. */
export function getContentPrincipalKeys(content: ContentSummary): string[] {
    const keys = [content.getCreator(), content.getModifier(), content.getOwner()]
        .filter((key) => key != null)
        .map((key) => key.toString());

    return [...new Set(keys)];
}

function createByProperty(
    id: string,
    label: string,
    time: Date | undefined,
    principalKey: string | undefined,
    names: PrincipalNames,
): ContentProperty[] {
    if (!time || !principalKey) return [];

    const who = names.get(principalKey) || principalKey;

    return [{ id, label, value: i18n('text.by', formatDateTimeWithSeconds(time), who) }];
}

function createOwnerProperty(owner: string | undefined, names: PrincipalNames): ContentProperty[] {
    if (!owner) return [];

    const displayName = names.get(owner);

    return [{ id: 'owner', label: i18n('field.owner'), value: displayName ?? '', title: displayName ? owner : '' }];
}

/** The general properties of a content: id, type, application, dates with who made the change, language and owner. */
export function createContentInfoProperties(content: ContentSummary, names: PrincipalNames): ContentProperty[] {
    const type = content.getType();
    const firstPublished = content.getPublishFirstTime();
    const language = content.getLanguage();

    return [
        { id: 'id', label: i18n('field.id'), value: content.getId() },
        { id: 'type', label: i18n('field.type'), value: type.getLocalName() || type.toString() },
        { id: 'app', label: i18n('field.app'), value: type.getApplicationKey().getName() },
        ...createByProperty(
            'created',
            i18n('field.created'),
            content.getCreatedTime(),
            content.getCreator()?.toString(),
            names,
        ),
        ...createByProperty(
            'modified',
            i18n('field.modified'),
            content.getModifiedTime(),
            content.getModifier()?.toString(),
            names,
        ),
        ...(firstPublished
            ? [
                  {
                      id: 'firstPublished',
                      label: i18n('field.firstPublished'),
                      value: formatDateTimeWithSeconds(firstPublished),
                  },
              ]
            : []),
        ...(language ? [{ id: 'lang', label: i18n('field.lang'), value: language }] : []),
        ...createOwnerProperty(content.getOwner()?.toString(), names),
    ];
}

/** When the content goes online and offline, for the dates that are set. */
export function createContentScheduleProperties(content: ContentSummary): ContentProperty[] {
    const from = content.getPublishFromTime();
    const to = content.getPublishToTime();

    return [
        ...(from
            ? [{ id: 'onlineFrom', label: i18n('field.onlineFrom'), value: formatDateTimeWithSeconds(from) }]
            : []),
        ...(to ? [{ id: 'onlineTo', label: i18n('field.onlineTo'), value: formatDateTimeWithSeconds(to) }] : []),
    ];
}
