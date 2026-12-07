import { useStore } from '@nanostores/preact';
import { $projects } from './projects.store';

/** Undefined keeps the active-project fallback; null prevents it for an unknown or unconfigured project. */
export function useProjectLanguage(projectName?: string): string | null | undefined {
    const { projects } = useStore($projects, { keys: ['projects'] });
    return projectName
        ? (projects.find((project) => project.getName() === projectName)?.getLanguage() ?? null)
        : undefined;
}
