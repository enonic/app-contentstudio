import { type Principal } from '@enonic/ui-types';
import { isPrincipalKey } from '@enonic/ui-utils';
import { map } from 'nanostores';
import { parseBoolean, parseString } from '../lib/format/values';
import { parsePrincipal, type PrincipalJson } from '../lib/cms/security/principal';

type ConfigServices = {
    contentUrl: string;
    stylesUrl: string;
    importContentUrl: string;
    exportServiceUrl: string;
    aiContentOperatorWsServiceUrl: string;
    aiTranslatorLicenseServiceUrl: string;
    aiTranslatorWsServiceUrl: string;
};

type ConfigStore = {
    // App
    appId: string;
    appVersion: string;
    adminUrl: string;
    assetsUri: string;
    toolUri: string;
    locale: string;
    // Session
    user?: Principal;
    sessionTimeoutMs: number;
    sessionUrl: string;
    /** The groups and roles the current user is a member of, directly or transitively. */
    principals: Principal[];
    // Flags
    excludeDependencies: boolean;
    allowContentUpdate: boolean;
    allowPathTransliteration: boolean;
    enableTextComponent: boolean;
    defaultPublishFromTime?: string;
    requiredPublishFrom: boolean;
    // AI
    aiEnabled: boolean;
    sharedSocketUrl: string;
    // True on the browse page, false on the wizard page
    browseMode: boolean;
    // Services
    extensionApiUrl: string;
    branch: string;
    services: ConfigServices;
};

type ConfigJson = {
    appId: unknown;
    appVersion: unknown;
    adminUrl?: unknown;
    assetsUri?: unknown;
    toolUri?: unknown;
    locale?: unknown;
    user: unknown;
    sessionTimeoutMs?: unknown;
    sessionUrl?: unknown;
    principals?: unknown;
    excludeDependencies?: unknown;
    allowContentUpdate?: unknown;
    allowPathTransliteration?: unknown;
    enableTextComponent?: unknown;
    defaultPublishFromTime?: unknown;
    requiredPublishFrom?: unknown;
    aiEnabled?: unknown;
    sharedSocketUrl?: unknown;
    browseMode?: unknown;
    extensionApiUrl?: unknown;
    branch?: unknown;
    services?: {
        contentUrl?: unknown;
        stylesUrl?: unknown;
        importContentUrl?: unknown;
        exportServiceUrl?: unknown;
        aiContentOperatorWsServiceUrl?: unknown;
        aiTranslatorLicenseServiceUrl?: unknown;
        aiTranslatorWsServiceUrl?: unknown;
    };
};

const DEFAULT_CONFIG: Readonly<ConfigStore> = {
    appId: '',
    appVersion: '',
    adminUrl: '/admin',
    assetsUri: '',
    toolUri: '',
    locale: '',
    user: undefined,
    sessionTimeoutMs: 0,
    sessionUrl: '',
    principals: [],
    excludeDependencies: true,
    allowContentUpdate: false,
    allowPathTransliteration: true,
    enableTextComponent: false,
    defaultPublishFromTime: undefined,
    requiredPublishFrom: false,
    aiEnabled: false,
    sharedSocketUrl: '',
    browseMode: false,
    extensionApiUrl: '',
    branch: '',
    services: {
        contentUrl: '',
        stylesUrl: '',
        importContentUrl: '',
        exportServiceUrl: '',
        aiContentOperatorWsServiceUrl: '',
        aiTranslatorLicenseServiceUrl: '',
        aiTranslatorWsServiceUrl: '',
    },
};

export const $config = map<ConfigStore>(structuredClone(DEFAULT_CONFIG));

export function initConfig(scriptId: string): void {
    const scriptElement = document.getElementById(scriptId);
    if (!scriptElement) {
        console.error(`Unable to locate config script #${scriptId}.`);
        return;
    }

    const config = parseConfig(scriptElement.textContent ?? '');
    if (config) {
        $config.set(config);
    }
}

//
// * Utilities
//

function parsePrincipals(value: unknown): Principal[] {
    if (!Array.isArray(value)) {
        return [];
    }

    return (value as PrincipalJson[]).filter((json) => isPrincipalKey(json?.key ?? '')).map(parsePrincipal);
}

function parseConfig(content: string): ConfigStore | undefined {
    try {
        const config = JSON.parse(content) as ConfigJson;

        return {
            appId: parseString(config.appId),
            appVersion: parseString(config.appVersion),
            adminUrl: parseString(config.adminUrl ?? DEFAULT_CONFIG.adminUrl),
            assetsUri: parseString(config.assetsUri),
            toolUri: parseString(config.toolUri),
            locale: parseString(config.locale),
            user: config.user ? parsePrincipal(config.user as PrincipalJson) : undefined,
            sessionTimeoutMs: Math.max(0, Number(config.sessionTimeoutMs) || 0),
            sessionUrl: parseString(config.sessionUrl),
            principals: parsePrincipals(config.principals),
            excludeDependencies: parseBoolean(config.excludeDependencies),
            allowContentUpdate: parseBoolean(config.allowContentUpdate),
            allowPathTransliteration: parseBoolean(config.allowPathTransliteration),
            enableTextComponent: parseBoolean(config.enableTextComponent),
            defaultPublishFromTime: parseString(config.defaultPublishFromTime),
            requiredPublishFrom: parseBoolean(config.requiredPublishFrom),
            aiEnabled: parseBoolean(config.aiEnabled),
            sharedSocketUrl: parseString(config.sharedSocketUrl),
            browseMode: parseBoolean(config.browseMode),
            extensionApiUrl: parseString(config.extensionApiUrl),
            branch: parseString(config.branch),
            services: {
                contentUrl: parseString(config.services?.contentUrl),
                stylesUrl: parseString(config.services?.stylesUrl),
                importContentUrl: parseString(config.services?.importContentUrl),
                exportServiceUrl: parseString(config.services?.exportServiceUrl),
                aiContentOperatorWsServiceUrl: parseString(config.services?.aiContentOperatorWsServiceUrl),
                aiTranslatorLicenseServiceUrl: parseString(config.services?.aiTranslatorLicenseServiceUrl),
                aiTranslatorWsServiceUrl: parseString(config.services?.aiTranslatorWsServiceUrl),
            },
        } satisfies ConfigStore;
    } catch (error) {
        console.error('Unable to parse config script content.', error);
        return;
    }
}
