import { Branch } from '../../../shared/lib/cms/content/Branch';

// A link inside the site engine preview reports a portal path: `…/inline/<project>/<branch>/<content path>`.
// Other rendering engines report the content path itself.
export function toContentPath(previewPath: string, projectName: string, branch: Branch = Branch.DRAFT): string {
    const prefix = `inline/${projectName}/${branch}`;
    const index = previewPath.indexOf(prefix);

    return (index > -1 && previewPath.substring(index + prefix.length)) || previewPath;
}
