import { describe, expect, it } from 'vitest';
import { toContentTypeName } from '../../../../shared/lib/cms/schema/contentTypeName';
import { createDependencyLabel } from './createDependencyLabel';

describe('createDependencyLabel', () => {
    it('uses the title when there is one', () => {
        expect(createDependencyLabel(toContentTypeName('com.example:news-article'), 3, 'Nyhetsartikkel')).toBe(
            'Nyhetsartikkel (3)',
        );
    });

    it('makes a name from the type when there is no title', () => {
        expect(createDependencyLabel(toContentTypeName('com.example:news-article'), 3)).toBe('News Article (3)');
        expect(createDependencyLabel(toContentTypeName('com.example:news-article'), 3, '')).toBe('News Article (3)');
    });
});
