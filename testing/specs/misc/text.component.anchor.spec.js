/**
 * Created on 23.05.2018.
 */
const assert = require('node:assert');
const webDriverHelper = require('../../libs/WebDriverHelper');
const studioUtils = require('../../libs/studio.utils.js');
const ContentWizard = require('../../page_objects/wizardpanel/content.wizard.panel');
const contentBuilder = require('../../libs/content.builder');
const PageComponentView = require('../../page_objects/wizardpanel/liveform/page.components.view');
const InsertAnchorDialog = require('../../page_objects/wizardpanel/html-area/insert.anchor.dialog.cke');
const appConst = require('../../libs/app_const');
const TextComponentInspectionPanel = require('../../page_objects/wizardpanel/liveform/inspection/text.component.inspect.panel');

describe('text.component.anchor.spec: insert an anchor in a text component, duplicate the component, navigate in PCV tree', function () {
    this.timeout(appConst.SUITE_TIMEOUT);
    if (typeof browser === 'undefined') {
        webDriverHelper.setupBrowser();
    }
    let SITE;
    const CONTROLLER_NAME = appConst.CONTROLLER_NAME.MAIN_REGION;
    const EXPECTED_DATA_CKE = '<a id="test_anchor" name="test_anchor"></a>';
    const VALID_ANCHOR_TEXT = 'test_anchor';
    const TEST_TEXT = 'test1';

    it(`Precondition: new site with 'main region' controller should be created`, async () => {
        let displayName = contentBuilder.generateRandomName('site');
        SITE = contentBuilder.buildSite(displayName, null, [appConst.APP_CONTENT_TYPES], CONTROLLER_NAME);
        await studioUtils.doAddSite(SITE);
    });

    it(`GIVEN text component is inserted AND 'Insert Anchor' dialog is opened WHEN valid anchor name has been typed AND 'Insert' button pressed THEN the anchor should be present in the text editor`, async () => {
        let contentWizard = new ContentWizard();
        let pageComponentView = new PageComponentView();
        let textComponentInspectionPanel = new TextComponentInspectionPanel();
        let insertAnchorDialog = new InsertAnchorDialog();
        // 1. Open existing site and open 'Page Component View':
        await studioUtils.selectContentAndOpenWizard(SITE.displayName);
        // 2. Click on minimize-toggle, collapse the content form:
        await contentWizard.clickOnCollapseContentForm();
        // 3. Insert new text-component in 'main' region:
        await pageComponentView.rightClickAndOpenContextMenu('main');
        await pageComponentView.selectContextMenuItem([
            appConst.COMPONENT_VIEW_MENU_ITEMS.INSERT,
            appConst.PCV_MENU_ITEM.TEXT,
        ]);
        //await textComponentCke.switchToLiveEditFrame();
        // 4. Open 'Insert Anchor' dialog and type the anchor name:
        await textComponentInspectionPanel.clickInTextArea();
        await textComponentInspectionPanel.clickOnInsertAnchorButton();
        await insertAnchorDialog.typeInTextInput(VALID_ANCHOR_TEXT);
        await studioUtils.saveScreenshot('anchor_text_typed');
        // 5. Click on 'Insert' button and close the dialog:
        await insertAnchorDialog.clickOnInsertButtonAndWaitForClosed();
        //await contentWizard.switchToLiveEditFrame();
        // 6. Verify that the anchor is inserted in the text editor:
        let actualText = await textComponentInspectionPanel.getTextFromEditor();
        assert.ok(actualText.includes(EXPECTED_DATA_CKE), 'The anchor should be present in the text editor');
    });

    // verifies XP-4949 HTML Area - Modal dialogs must handle close on Esc
    it(`GIVEN text component is inserted AND 'Insert Anchor' dialog is opened WHEN 'Esc' key has been pressed THEN the dialog should be closed`, async () => {
        let contentWizard = new ContentWizard();
        let pageComponentView = new PageComponentView();
        let textComponentInspectionPanel = new TextComponentInspectionPanel();
        let insertAnchorDialog = new InsertAnchorDialog();
        // 1. Open existing site:
        await studioUtils.selectContentAndOpenWizard(SITE.displayName);
        // 2. Click on minimize-toggle, collapse the content form:
        await contentWizard.clickOnCollapseContentForm();
        // 3. Insert new text-component in 'main' region:
        await pageComponentView.rightClickAndOpenContextMenu('main');
        await pageComponentView.selectContextMenuItem([
            appConst.COMPONENT_VIEW_MENU_ITEMS.INSERT,
            appConst.PCV_MENU_ITEM.TEXT,
        ]);
        // 4. Open 'Insert Anchor' modal dialog:
        await textComponentInspectionPanel.clickInTextArea();
        await textComponentInspectionPanel.clickOnInsertAnchorButton();
        // 5. Press 'Esc' key and verify that the dialog is closed:
        await contentWizard.pressEscKey();
        await insertAnchorDialog.waitForDialogClosed();
    });

    it(`GIVEN 'Insert Anchor' dialog is opened WHEN anchor name with a whitespace has been typed AND 'Insert' button pressed THEN 'Invalid value entered' message should be displayed`, async () => {
        let contentWizard = new ContentWizard();
        let pageComponentView = new PageComponentView();
        let textComponentInspectionPanel = new TextComponentInspectionPanel();
        let insertAnchorDialog = new InsertAnchorDialog();
        // 1. Open existing site:
        await studioUtils.selectContentAndOpenWizard(SITE.displayName);
        // 2. Click on minimize-toggle, collapse the content form:
        await contentWizard.clickOnCollapseContentForm();
        // 3. Insert new text-component in 'main' region:
        await pageComponentView.rightClickAndOpenContextMenu('main');
        await pageComponentView.selectContextMenuItem([
            appConst.COMPONENT_VIEW_MENU_ITEMS.INSERT,
            appConst.PCV_MENU_ITEM.TEXT,
        ]);
        // 4. Open 'Insert Anchor' modal dialog and type an invalid name (with a whitespace):
        await textComponentInspectionPanel.clickInTextArea();
        await textComponentInspectionPanel.clickOnInsertAnchorButton();
        await insertAnchorDialog.typeInTextInput('test anchor');
        // 5. Click on 'Insert' button, the anchor is not inserted:
        await insertAnchorDialog.clickOnInsertButton();
        // 6. Verify the validation message:
        await studioUtils.saveScreenshot('invalid_text_in_anchor');
        let msg = await insertAnchorDialog.getValidationMessage();
        assert.equal(
            msg,
            appConst.VALIDATION_MESSAGE.INVALID_VALUE_ENTERED,
            "'Invalid value entered' should be displayed in the modal dialog",
        );
    });

    // Verifies the issue - Page Component View - incorrect component name for the duplicated text component #3160
    // https://github.com/enonic/app-contentstudio/issues/3160
    it(`GIVEN text component with a text is inserted AND saved WHEN the component has been duplicated THEN two text components with the same name should be present in PCV tree`, async () => {
        let contentWizard = new ContentWizard();
        let pageComponentView = new PageComponentView();
        let textComponentInspectionPanel = new TextComponentInspectionPanel();
        // 1. Open existing site and open 'Page Component View':
        await studioUtils.selectContentAndOpenWizard(SITE.displayName);
        // 2. Click on minimize-toggle, collapse the content form:
        await contentWizard.clickOnCollapseContentForm();
        // 3. Insert new text-component in 'main' region:
        await pageComponentView.rightClickAndOpenContextMenu('main');
        await pageComponentView.selectContextMenuItem([
            appConst.COMPONENT_VIEW_MENU_ITEMS.INSERT,
            appConst.PCV_MENU_ITEM.TEXT,
        ]);
        // 4. Type the text in the editor and save the site:
        await textComponentInspectionPanel.typeTextInEditor(TEST_TEXT);
        await contentWizard.waitAndClickOnSave();
        let actualComponents = await pageComponentView.getTextComponentsDisplayName();
        assert.equal(actualComponents.length, 1, 'One text component should be present in the PCV tree');
        // 5. Open the context menu of the text component:
        await pageComponentView.rightClickAndOpenContextMenu(TEST_TEXT);
        // 6. Click on 'Duplicate' menu item:
        await pageComponentView.clickOnMenuItem(appConst.COMPONENT_VIEW_MENU_ITEMS.DUPLICATE);
        await contentWizard.waitForNotificationMessage();
        // 7. Verify that the site is saved automatically - 'Saved' button gets visible:
        await contentWizard.waitForSavedButtonVisible();
        // 8. Verify the number and the names of text components:
        actualComponents = await pageComponentView.getTextComponentsDisplayName();
        assert.equal(
            actualComponents.length,
            2,
            'Two text components should be present after the component has been duplicated',
        );
        assert.equal(actualComponents[0], TEST_TEXT, 'Expected name should be displayed in the first text component');
        assert.equal(actualComponents[1], TEST_TEXT, 'Expected name should be displayed in the second text component');
    });

    it(`GIVEN context menu is opened for a text component in PCV WHEN 'Select parent' menu item has been clicked THEN the parent region should be selected in PCV tree`, async () => {
        let contentWizard = new ContentWizard();
        let pageComponentView = new PageComponentView();
        // 1. Open existing site and open 'Page Component View':
        await studioUtils.selectContentAndOpenWizard(SITE.displayName);
        // 2. Click on minimize-toggle, collapse the content form:
        await contentWizard.clickOnCollapseContentForm();
        await pageComponentView.waitForItemNotSelected('main');
        // 3. Open the context menu of the text component:
        await pageComponentView.rightClickAndOpenContextMenu(TEST_TEXT);
        // 4. Click on 'Select parent' menu item:
        await pageComponentView.clickOnMenuItem(appConst.COMPONENT_VIEW_MENU_ITEMS.SELECT_PARENT);
        // 5. Verify that the parent region gets selected:
        await pageComponentView.waitForItemSelected('main');
    });

    // Verifies https://github.com/enonic/app-contentstudio/issues/8586 Keyboard navigation not working in the Page Components View
    // Arrow keys move the focus only, 'Enter' selects the focused item.
    it(`GIVEN an item is selected in PCV WHEN Arrow down/up has been pressed THEN the focus should be moved to the next/previous item AND the selection should be changed only after pressing 'Enter'`, async () => {
        let contentWizard = new ContentWizard();
        let pageComponentView = new PageComponentView();
        // 1. Open existing site and open 'Page Component View':
        await studioUtils.selectContentAndOpenWizard(SITE.displayName);
        // 2. Click on minimize-toggle, collapse the content form:
        await contentWizard.clickOnCollapseContentForm();
        // 3. Select the root item:
        await pageComponentView.clickOnComponent('main region');
        await pageComponentView.waitForItemSelected('main region');
        // 4. Press the Arrow down key:
        await pageComponentView.pressArrowDown();
        await studioUtils.saveScreenshot('arrow_down_key_pressed_1_pcv');
        // 5. Verify that the focus is moved to the next item, but the selection is not changed:
        await pageComponentView.waitForItemFocused('main');
        await pageComponentView.waitForItemNotSelected('main');
        await pageComponentView.waitForItemSelected('main region');
        // 6. Press 'Enter' and verify that the focused item gets selected:
        await pageComponentView.pressEnterKey();
        await pageComponentView.waitForItemSelected('main');
        await pageComponentView.waitForItemNotSelected('main region');
        // 7. Press the Arrow down key, the focus is moved to the next item, the selection is not changed:
        await pageComponentView.pressArrowDown();
        await studioUtils.saveScreenshot('arrow_down_key_pressed_2_pcv');
        await pageComponentView.waitForItemFocused('test1');
        await pageComponentView.waitForItemNotSelected('test1');
        await pageComponentView.waitForItemSelected('main');
        // 'Enter' is not pressed on the text component: selecting it moves the focus to the html-area in the Inspect panel.
        // 8. Press the Arrow Up key, the focus returns to the previous item:
        await pageComponentView.pressArrowUp();
        await studioUtils.saveScreenshot('arrow_up_key_pressed_1_pcv');
        await pageComponentView.waitForItemFocused('main');
        await pageComponentView.waitForItemSelected('main');
        // 9. Press the Arrow Up key again, the focus is moved to the root item, the selection is not changed:
        await pageComponentView.pressArrowUp();
        await studioUtils.saveScreenshot('arrow_up_key_pressed_2_pcv');
        await pageComponentView.waitForItemFocused('main region');
        await pageComponentView.waitForItemNotSelected('main region');
        await pageComponentView.waitForItemSelected('main');
        // 10. Press 'Enter' and verify that the root item gets selected:
        await pageComponentView.pressEnterKey();
        await pageComponentView.waitForItemSelected('main region');
        await pageComponentView.waitForItemNotSelected('main');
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
