import { type AppError, isPrincipalKey } from '@enonic/ui-utils';
import { type ResultAsync } from 'neverthrow';
import { resolvePrincipalsByKeys } from '../../../../entities/principal/api/principals.api';
import { type PrincipalNames } from './contentProperties';

const names = new Map<string, string>();

/** The display names resolved so far, without asking the server. */
export function getKnownPrincipalNames(): PrincipalNames {
    return names;
}

/** Resolves the display names of the principals, asking the server only for the keys it has not seen. */
export function loadPrincipalNames(keys: string[]): ResultAsync<PrincipalNames, AppError> {
    const unknownKeys = keys.filter((key) => !names.has(key)).filter(isPrincipalKey);

    return resolvePrincipalsByKeys(unknownKeys).map((principals) => {
        principals.forEach((principal) => names.set(principal.key, principal.displayName));

        return names;
    });
}
