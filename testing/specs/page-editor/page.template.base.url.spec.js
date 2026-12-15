/**
 * Created on 13.12.2026
 */
const assert = require('node:assert');
const webDriverHelper = require('../../libs/WebDriverHelper');
const studioUtils = require('../../libs/studio.utils.js');
const contentBuilder = require('../../libs/content.builder');
const appConst = require('../../libs/app_const');
const ContentWizard = require('../../page_objects/wizardpanel/content.wizard.panel');
const PageComponentView = require('../../page_objects/wizardpanel/liveform/page.components.view');
const LiveFormPanel = require('../../page_objects/wizardpanel/liveform/live.form.panel');
const TextComponentInspectionPanel = require('../../page_objects/wizardpanel/liveform/inspection/text.component.inspect.panel');

// Setting baseUrl in template HTML breaks Page Editor #5354
// https://github.com/enonic/app-contentstudio/issues/5354
describe("page.template.base.url.spec - Page Editor should work when the template HTML contains 'base' tag", function () {
    this.timeout(appConst.SUITE_TIMEOUT);
    if (typeof browser === 'undefined') {
        webDriverHelper.setupBrowser();
    }

    let SITE;
    const TEST_TEXT = 'base url text';
    // The host that is set in 'base' tag in the page template (base-url.page.html in 'All Content Types App'):
    const BASE_URL_HOST = 'www.my-site.com';

    // Messages in the browser console that mention the host from 'base' tag: requests that were sent to
    // the base URL instead of the admin URL (blocked by CORS policy, failed to load etc.)
    // The report that 'base' tag itself is blocked by "base-uri 'self'" policy is expected, so it is skipped.
    const getBaseUrlMessages = async () => {
        let logs = await studioUtils.getBrowser().getLogs('browser');
        return logs.filter((log) => log.message.includes(BASE_URL_HOST) && !log.message.includes('base-uri'));
    };

    it("Precondition: new site with 'base url' controller should be added", async () => {
        let displayName = contentBuilder.generateRandomName('site');
        // the controller renders <base href="https://www.my-site.com/"> in the page:
        SITE = contentBuilder.buildSite(
            displayName,
            null,
            [appConst.TEST_APPS_NAME.APP_CONTENT_TYPES],
            appConst.CONTROLLER_NAME.BASE_URL,
        );
        await studioUtils.doAddSiteByApi(SITE);
    });

    it("GIVEN site with 'base' tag in the template WHEN the site has been opened THEN Page Editor should be loaded AND its services should not be called on the base URL", async () => {
        let contentWizard = new ContentWizard();
        let pageComponentView = new PageComponentView();
        // 1. Drain the console log collected before the wizard is opened:
        await studioUtils.getBrowser().getLogs('browser');
        // 2. Open the existing site:
        await studioUtils.selectContentAndOpenWizard(SITE.displayName);
        await contentWizard.waitForLiveEditVisible();
        // 3. Verify that the page is rendered with the 'base' tag (the precondition of the bug):
        await contentWizard.switchToLiveEditFrame();
        let page = await studioUtils.getBrowser().execute(() => {
            let base = document.querySelector('base');
            return { baseHref: base ? base.getAttribute('href') : null, baseURI: document.baseURI };
        });
        assert.ok(
            page.baseHref && page.baseHref.includes(BASE_URL_HOST),
            `'base' tag with the foreign host should be present in the page, actual: ${page.baseHref}`,
        );
        // the tag should not change the base URL of the page in Page Editor:
        assert.ok(
            !page.baseURI.includes(BASE_URL_HOST),
            `Base URL of the page in Page Editor should not be changed by 'base' tag, actual: ${page.baseURI}`,
        );
        // 4. Verify that Page Editor is initialized in the frame - its overlay is rendered:
        let liveFormPanel = new LiveFormPanel();
        let isEditorInitialized = await liveFormPanel
            .getPageEditorOverlayShadowHost()
            .then(() => true)
            .catch(() => false);
        await contentWizard.switchToMainFrame();
        await studioUtils.saveScreenshot('base_url_page_editor_loaded');
        if (!isEditorInitialized) {
            // the editor script was not loaded - report the requests that were sent to the base URL:
            let failedRequests = await getBaseUrlMessages();
            assert.fail(
                `Page Editor is not initialized in the page with 'base' tag, requests to the base URL: ` +
                    JSON.stringify(failedRequests),
            );
        }
        // 5. Verify that the region of the page is displayed in Page Component View:
        await contentWizard.clickOnCollapseContentForm();
        await pageComponentView.waitForItemDisplayed('main');
        // 6. Verify that i18n and other services were not called on the base URL:
        let messages = await getBaseUrlMessages();
        assert.equal(
            messages.length,
            0,
            'Services should be called on the admin URL, not on the base URL: ' + JSON.stringify(messages),
        );
    });

    it("GIVEN site with 'base' tag in the template is opened WHEN text component has been inserted and saved THEN the text should be displayed in Live Edit", async () => {
        let contentWizard = new ContentWizard();
        let pageComponentView = new PageComponentView();
        let liveFormPanel = new LiveFormPanel();
        let textComponentInspectionPanel = new TextComponentInspectionPanel();
        // 1. Open the existing site:
        await studioUtils.selectContentAndOpenWizard(SITE.displayName);
        await studioUtils.getBrowser().getLogs('browser');
        // 2. Click on minimize-toggle, expand Live Edit and open Page Component modal dialog:
        await contentWizard.clickOnCollapseContentForm();
        // 3. Insert a text-component in PCV:
        await pageComponentView.rightClickAndOpenContextMenu('main');
        await pageComponentView.selectContextMenuItem([
            appConst.COMPONENT_VIEW_MENU_ITEMS.INSERT,
            appConst.PCV_MENU_ITEM.TEXT,
        ]);
        // 4. Insert a text in the text-component:
        await textComponentInspectionPanel.waitForOpened();
        await textComponentInspectionPanel.clickInTextArea();
        await textComponentInspectionPanel.typeTextInEditor(TEST_TEXT);
        // 5. Save the content:
        await contentWizard.waitAndClickOnSave();
        await contentWizard.waitForNotificationMessage();
        // 6. Verify that the component is rendered in Live Edit:
        await contentWizard.switchToLiveEditFrame();
        await liveFormPanel.waitForTextComponentDisplayed(TEST_TEXT);
        await contentWizard.switchToMainFrame();
        await studioUtils.saveScreenshot('base_url_text_component_inserted');
        // 7. Verify that the component was loaded from the admin URL, not from the base URL:
        let messages = await getBaseUrlMessages();
        assert.equal(
            messages.length,
            0,
            'Components should be loaded from the admin URL, not from the base URL: ' + JSON.stringify(messages),
        );
    });

    beforeEach(() => studioUtils.navigateToContentStudioApp());
    afterEach(() => studioUtils.doCloseAllWindowTabsAndNavigateToHome());
    before(async () => {
        if (typeof browser !== 'undefined') {
            await studioUtils.getBrowser().setWindowSize(appConst.BROWSER_WIDTH, appConst.BROWSER_HEIGHT);
        }
        return console.log('specification starting: ' + this.title);
    });
});
