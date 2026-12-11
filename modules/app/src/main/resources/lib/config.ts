import { extensionUrl, getToolUrl, getHomeToolUrl, getVersion } from '/lib/xp/admin';
import { User, UserKey, getUser, getProfile, getMemberships } from '/lib/xp/auth';
import { getPhrases } from '/lib/xp/i18n';
import { assetUrl, apiUrl, serviceUrl } from '/lib/xp/portal';

export const configJsonId = 'contentstudio-config-json';
export const profileScope = 'notifications';

interface GetMarketConfigBean {
    getMarketApi(): string;
}

function geti18nPhrases(locales: string[]): Record<string, string> {
    const phrases: Record<string, string> = {};
    const bundles = ['i18n/common', 'i18n/phrases', 'i18n/widgets', 'i18n/dialogs', 'i18n/page-editor', 'i18n/wcag'];

    bundles.forEach(function (bundle) {
        const bundlePhrases = getPhrases(locales, [bundle]);
        for (const key in bundlePhrases) {
            if (Object.prototype.hasOwnProperty.call(bundlePhrases, key)) {
                phrases[key] = bundlePhrases[key];
            }
        }
    });

    return phrases;
}

export function getConfig(locales: string[], aiEnabled: boolean, browseMode: boolean): Record<string, unknown> {
    const allowContentUpdate = app.config['publishingWizard.allowContentUpdate'] !== 'false';
    const excludeDependencies = app.config['publishingWizard.excludeDependencies'] !== 'false';
    const allowPathTransliteration = app.config['contentWizard.allowPathTransliteration'] !== 'false';
    const enableCollaboration = app.config['contentWizard.enableCollaboration'] !== 'false';
    const checkLatestVersion = app.config['settings.checkLatestVersion'] !== 'false';
    const enableTextComponent = app.config['settings.enableTextComponent'] === 'true';
    const defaultPublishFromTime = parseTime(app.config['publishingWizard.defaultPublishFromTime'] || '12:00');
    const requiredPublishFrom = app.config['publishingWizard.requiredPublishFrom'] === 'true' || false;
    const toolUri = getToolUrl(app.name, 'main');
    const theme = 'light';

    const user: User | null = getUser();
    if (!user) {
        throw new Error('User not found');
    }

    let lastDismissedVersion;
    if (checkLatestVersion) {
        lastDismissedVersion = getLastDismissedVersion(user.key);
    }

    return {
        allowContentUpdate,
        excludeDependencies,
        allowPathTransliteration,
        checkLatestVersion,
        enableTextComponent,
        adminUrl: getHomeToolUrl(),
        assetsUri: assetUrl({
            path: '',
        }),
        toolUri: toolUri,
        appId: app.name,
        appVersion: app.version,
        xpVersion: getVersion(),
        branch: 'draft',
        enableCollaboration,
        defaultPublishFromTime,
        requiredPublishFrom,
        locale: locales[0],
        marketApi: exports.getMarketApi(),
        services: {
            contentUrl: apiUrl({
                api: `${app.name}:content`,
            }),
            stylesUrl: apiUrl({
                api: `${app.name}:styles`,
            }),
            exportServiceUrl: apiUrl({
                api: `${app.name}:export`,
            }),
            importContentUrl: apiUrl({
                api: `${app.name}:import-content`,
            }),
            eventsUrl: apiUrl({
                api: `${app.name}:events`,
            }),
            dismissNotificationUrl: apiUrl({
                api: `${app.name}:dismiss-notification`,
            }),
            aiContentOperatorWsServiceUrl: serviceUrl({
                service: 'ws',
                application: 'com.enonic.app.ai.contentoperator',
                type: 'websocket',
            }),
            aiTranslatorLicenseServiceUrl: serviceUrl({
                service: 'license',
                application: 'com.enonic.app.ai.translator',
            }),
            aiTranslatorWsServiceUrl: serviceUrl({
                service: 'ws',
                application: 'com.enonic.app.ai.translator',
                type: 'websocket',
            }),
        },
        theme,
        extensionApiUrl: apiUrl({
            api: 'admin:extension',
        }),
        phrasesAsJson: JSON.stringify(geti18nPhrases(locales)),
        sharedSocketUrl: assetUrl({
            path: 'shared-socket.js',
        }),
        menuLoaderUrl: extensionUrl({
            application: 'com.enonic.xp.app.main',
            extension: 'menu-loader',
        }),
        user,
        sessionTimeoutMs: (
            __.newBean('com.enonic.app.contentstudio.session.SessionInfoBean') as {
                getTimeoutMillis(): number;
            }
        ).getTimeoutMillis(),
        sessionUrl: apiUrl({ api: `${app.name}:session` }),
        principals: getMemberships(user.key, true),
        aiEnabled,
        browseMode,
        lastDismissedVersion,
    };
}

function parseTime(value: string): Optional<string> {
    return /^(0[0-9]|1[0-9]|2[0-3]):([0-5][0-9])$/.test(value) ? value : null;
}

export function getMarketApi() {
    const marketConfigBean = __.newBean('com.enonic.app.main.GetMarketConfigBean') as GetMarketConfigBean;
    return __.toNativeObject(marketConfigBean.getMarketApi());
}

function getLastDismissedVersion(principalKey: UserKey): string {
    const userProfile = getProfile({
        key: principalKey,
        scope: profileScope,
    }) as Record<string, any>;

    return userProfile?.[getUnderscoredAppName()]?.['upgrade']?.['version'] || '';
}

export function getUnderscoredAppName(): string {
    return app.name.replace(/\./g, '_');
}
