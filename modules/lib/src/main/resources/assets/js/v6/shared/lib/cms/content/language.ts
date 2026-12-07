export function resolveContentLanguage(
    contentLanguage?: string | null,
    projectLanguage?: string | null,
): string | undefined {
    return contentLanguage || projectLanguage || undefined;
}
