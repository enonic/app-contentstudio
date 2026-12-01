import { type ContentTypeName } from '@enonic/lib-admin-ui/schema/content/ContentTypeName';
import { capitalize } from '../../../../shared/lib/format/capitalize';

/** Labels a dependency group with the content type's title, or with a name made from the type when there is no title. */
export function createDependencyLabel(contentType: ContentTypeName, itemCount: number, title?: string): string {
    if (title) return `${title} (${itemCount})`;

    const name = contentType.toString().split(':').pop();

    if (!name) return contentType.toString();

    const typeName = name
        .split('-')
        .map((part) => capitalize(part))
        .join(' ');

    return `${typeName} (${itemCount})`;
}
