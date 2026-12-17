import { describe, expect, it, beforeEach } from 'vitest';
import { parsePrincipal } from '../../shared/lib/cms/security/principal';
import { $config } from '../../shared/config/config.store';
import { $aiInstructions } from './ai.store';
import { buildPluginConfig } from './ai.snapshots';

describe('buildPluginConfig', () => {
    beforeEach(() => {
        $config.set({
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
            excludeDependencies: false,
            allowContentUpdate: false,
            allowPathTransliteration: true,
            enableTextComponent: false,
            defaultPublishFromTime: undefined,
            requiredPublishFrom: false,
            aiEnabled: true,
            sharedSocketUrl: 'wss://shared',
            browseMode: false,
            extensionApiUrl: '',
            branch: '',
            services: {
                contentUrl: '',
                stylesUrl: '',
                importContentUrl: '',
                exportServiceUrl: '',
                aiContentOperatorWsServiceUrl: 'wss://operator',
                aiTranslatorLicenseServiceUrl: 'https://license',
                aiTranslatorWsServiceUrl: 'wss://translator',
            },
        });
        $aiInstructions.set({ translator: 'translate well', contentOperator: undefined });
    });

    it('builds the translator config from CS config and instructions', () => {
        expect(buildPluginConfig('ai.translator')).toEqual({
            wsServiceUrl: 'wss://translator',
            licenseServiceUrl: 'https://license',
            sharedSocketUrl: 'wss://shared',
            instructions: 'translate well',
        });
    });

    it('falls back to an empty instructions string when none are set', () => {
        $aiInstructions.set(null);
        expect(buildPluginConfig('ai.translator').instructions).toBe('');
    });

    it('includes the current user when set', () => {
        $config.setKey(
            'user',
            parsePrincipal({
                key: 'user:system:edloidas',
                displayName: 'Mikita Taukachou',
                modifiedTime: new Date().toISOString(),
            }),
        );
        expect(buildPluginConfig('ai.contentOperator').user).toEqual({
            key: 'user:system:edloidas',
            displayName: 'Mikita Taukachou',
        });
    });

    it('omits user when none is set', () => {
        expect(buildPluginConfig('ai.contentOperator').user).toBeUndefined();
    });
});
