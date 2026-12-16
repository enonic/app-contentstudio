import { describe, expect, it } from 'vitest';
import { Branch } from '../../../shared/lib/cms/content/Branch';
import { toContentPath } from './previewPath';

describe('toContentPath', () => {
    it('should cut the portal prefix of the active project', () => {
        expect(toContentPath('/admin/site/inline/my-project/draft/site/page', 'my-project')).toBe('/site/page');
    });

    it('should keep a path that is not a portal path', () => {
        expect(toContentPath('/site/page', 'my-project')).toBe('/site/page');
    });

    it('should keep a portal path of another project', () => {
        const path = '/admin/site/inline/other/draft/site/page';

        expect(toContentPath(path, 'my-project')).toBe(path);
    });

    it('should keep the portal path when nothing follows the prefix', () => {
        const path = '/admin/site/inline/my-project/draft';

        expect(toContentPath(path, 'my-project')).toBe(path);
    });

    it('should use the given branch', () => {
        expect(toContentPath('/admin/site/inline/my-project/master/site', 'my-project', Branch.MASTER)).toBe('/site');
    });
});
