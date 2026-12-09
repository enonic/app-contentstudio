/**
 * Created on 26.01.2024 updated on 30.06.2026
 */
const assert = require('node:assert');
const webDriverHelper = require('../../libs/WebDriverHelper');
const studioUtils = require('../../libs/studio.utils.js');
const ContentWizard = require('../../page_objects/wizardpanel/content.wizard.panel');
const contentBuilder = require('../../libs/content.builder');
const PageComponentView = require('../../page_objects/wizardpanel/liveform/page.components.view');
const LiveFormPanel = require('../../page_objects/wizardpanel/liveform/live.form.panel');
const appConst = require('../../libs/app_const');
const InsertImageDialog = require('../../page_objects/wizardpanel/html-area/insert.image.dialog.cke');
const FragmentInspectionPanel = require('../../page_objects/wizardpanel/liveform/inspection/fragment.inspection.panel');
const TextComponentInspectionPanel = require('../../page_objects/wizardpanel/liveform/inspection/text.component.inspect.panel');

describe('image.text.component.as.fragment.spec - tests for saving a text component with an image as fragment', function () {
    this.timeout(appConst.SUITE_TIMEOUT);
    if (typeof browser === 'undefined') {
        webDriverHelper.setupBrowser();
    }
    let SITE;
    const CONTROLLER_NAME = appConst.CONTROLLER_NAME.MAIN_REGION;
    const TEST_IMAGE = appConst.TEST_IMAGES.POP_03;

    // verifies task: Images inside Text component failed to render in a fragment #7075
    it(`GIVEN an image has been inserted in a text component WHEN the component has been saved as fragment AND 'Edit Fragment' button has been clicked THEN 'src' attribute of the image should be resolved in the fragment component in 'Live Edit' of the site`, async () => {
        let contentWizard = new ContentWizard();
        let insertImageDialog = new InsertImageDialog();
        let pageComponentView = new PageComponentView();
        let liveFormPanel = new LiveFormPanel();
        let textComponentInspectionPanel = new TextComponentInspectionPanel();
        let fragmentInspectionPanel = new FragmentInspectionPanel();

        let displayName = contentBuilder.generateRandomName('site');
        SITE = contentBuilder.buildSite(displayName, null, [appConst.TEST_APPS_NAME.SIMPLE_SITE_APP], CONTROLLER_NAME);
        await studioUtils.doAddSiteByApi(SITE);

        // 1. Add a new site and open it:
        await studioUtils.selectContentAndOpenWizard(SITE.displayName);
        // 2. Click on minimize-toggle, maximize 'Live Edit', 'Page Component View' modal dialog should be loaded:
        await contentWizard.clickOnCollapseContentForm();
        // 3. Open the context menu for 'main' region and insert a text component:
        await pageComponentView.rightClickAndOpenContextMenu('main');
        await pageComponentView.selectContextMenuItem([
            appConst.COMPONENT_VIEW_MENU_ITEMS.INSERT,
            appConst.PCV_MENU_ITEM.TEXT,
        ]);
        // 4. Open 'Insert Image' dialog in Text Inspection panel and insert a decorative image in the text component:
        await textComponentInspectionPanel.clickInTextArea();
        await textComponentInspectionPanel.clickOnInsertImageButton();
        await insertImageDialog.waitForDialogVisible();
        await insertImageDialog.filterAndSelectImage(TEST_IMAGE);
        await insertImageDialog.clickOnDecorativeImageRadioButton();
        await insertImageDialog.clickOnInsertButton();
        // 5. Open the text component's context menu and click on 'Save as Fragment' menu item:
        await pageComponentView.rightClickAndOpenContextMenu('Text');
        await pageComponentView.clickOnMenuItem(appConst.COMPONENT_VIEW_MENU_ITEMS.SAVE_AS_FRAGMENT);
        // 6. Verify that the site is automatically saved and the single fragment is displayed in 'Page Component View':
        await contentWizard.waitForNotificationMessage();
        await fragmentInspectionPanel.waitForOpened();
        let fragments = await pageComponentView.getFragmentsDisplayName();
        assert.equal(fragments.length, 1, "Single fragment should be displayed in 'Page Component View'");
        // Verify the issue - Images inside Text component failed to render in a fragment #7075
        // 7. Verify that the image is loaded in the fragment component in 'Live Edit' of the site:
        await contentWizard.switchToLiveEditFrame();
        let srcAttr = await liveFormPanel.waitForImageLoadedInFragmentComponent(0);
        await contentWizard.switchToParentFrame();
        await studioUtils.saveScreenshot('fragment_image_in_site');
        assert.ok(srcAttr.includes('/admin/rest'), "Image in the fragment - Attribute 'src' is not correct");
        // 8. Click on 'Edit Fragment' button and switch to the fragment-wizard in the new browser tab:
        await fragmentInspectionPanel.clickOnEditFragmentButton();
        await studioUtils.doSwitchToNewWizard();
        // 9. Verify that the image is loaded in 'Live Edit' of the fragment-wizard:
        await contentWizard.switchToLiveEditFrame();
        await liveFormPanel.waitForImageLoadedInTextComponent(0);
        await contentWizard.switchToParentFrame();
        await studioUtils.saveScreenshot('fragment_image_in_fragment_wizard');
        // 10. Go back to the browser tab with the site and refresh the page:
        await studioUtils.switchToContentTabWindow(SITE.displayName);
        await contentWizard.refresh();
        await contentWizard.waitForSpinnerNotVisible();
        await contentWizard.waitForLiveEditVisible();
        // 11. Verify that the image remains loaded in the fragment component after refreshing the page:
        await contentWizard.switchToLiveEditFrame();
        await liveFormPanel.waitForImageLoadedInFragmentComponent(0);
        await contentWizard.switchToParentFrame();
        await studioUtils.saveScreenshot('fragment_image_site_refreshed');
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
