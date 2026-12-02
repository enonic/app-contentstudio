import { atom } from 'nanostores';

export const $savedRevision = atom(0);

export function markFormSaved(): void {
    $savedRevision.set($savedRevision.get() + 1);
}
