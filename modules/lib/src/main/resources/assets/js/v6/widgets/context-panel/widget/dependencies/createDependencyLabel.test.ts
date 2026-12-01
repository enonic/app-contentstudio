import { describe, expect, it } from 'vitest';
import { ContentTypeName } from '@enonic/lib-admin-ui/schema/content/ContentTypeName';
import { createDependencyLabel } from './createDependencyLabel';

describe('createDependencyLabel', () => {
    it('uses the title when there is one', () => {
        expect(createDependencyLabel(new ContentTypeName('com.example:news-article'), 3, 'Nyhetsartikkel')).toBe(
            'Nyhetsartikkel (3)',
        );
    });

    it('makes a name from the type when there is no title', () => {
        expect(createDependencyLabel(new ContentTypeName('com.example:news-article'), 3)).toBe('News Article (3)');
        expect(createDependencyLabel(new ContentTypeName('com.example:news-article'), 3, '')).toBe('News Article (3)');
    });
});
