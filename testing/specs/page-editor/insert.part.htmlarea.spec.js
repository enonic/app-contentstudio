/**
 * Created on 15.10.2019.  updated on 27.06.2026
 */
const assert = require('node:assert');
const webDriverHelper = require('../../libs/WebDriverHelper');
const studioUtils = require('../../libs/studio.utils.js');
const ContentWizard = require('../../page_objects/wizardpanel/content.wizard.panel');
const contentBuilder = require('../../libs/content.builder');
const PageComponentView = require('../../page_objects/wizardpanel/liveform/page.components.view');
const LiveFormPanel = require('../../page_objects/wizardpanel/liveform/live.form.panel');
const HtmlAreaForm = require('../../page_objects/wizardpanel/htmlarea.form.panel');
const appConst = require('../../libs/app_const');
const PageComponentsWizardStepForm = require('../../page_objects/wizardpanel/wizard-step-form/page.components.wizard.step.form');
const PartInspectionPanel = require('../../page_objects/wizardpanel/liveform/inspection/part.inspection.panel');
const InsertablesPanel = require('../../page_objects/wizardpanel/liveform/insertables.panel');
const PageInspectionPanel = require('../../page_objects/wizardpanel/liveform/inspection/page.inspection.panel');
const WizardContextWindow = require('../../page_objects/wizardpanel/details/wizard.context.window.panel');
const TextComponentInspectionPanel = require('../../page_objects/wizardpanel/liveform/inspection/text.component.inspect.panel');
const FragmentInspectionPanel = require('../../page_objects/wizardpanel/liveform/inspection/fragment.inspection.panel');

describe('insert.part.htmlarea.spec - insert a part with html-area in htmlarea-content, check custom icons, fragments and context menu in PCV', function () {
    this.timeout(appConst.SUITE_TIMEOUT);
    if (typeof browser === 'undefined') {
        webDriverHelper.setupBrowser();
    }
    let SITE;
    const CONTROLLER_NAME = appConst.CONTROLLER_NAME.MAIN_REGION;
    let CONTENT_NAME;
    const HTML_AREA_PART_NAME = 'Html Area Example';
    const PART_FRAGMENT_NAME = 'fragment-html-area-example';
    const TEST_TEXT = 'Test text';
    let TEMPLATE;

    // Verifies - Page Editor is not updated after content is saved #1096
    it(`GIVEN 'Html Area Example' part has been inserted in new htmlarea-content WHEN text has been typed in the html-area AND the content saved THEN the text should be updated in the Page Editor`, async () => {
        let contentWizard = new ContentWizard();
        let pageComponentsWizardStepForm = new PageComponentsWizardStepForm();
        let liveFormPanel = new LiveFormPanel();
        let partInspectionPanel = new PartInspectionPanel();
        let displayName = contentBuilder.generateRandomName('site');
        SITE = contentBuilder.buildSite(displayName, null, [appConst.APP_CONTENT_TYPES], CONTROLLER_NAME);
        await studioUtils.doAddSite(SITE);
        let htmlAreaForm = new HtmlAreaForm();
        CONTENT_NAME = contentBuilder.generateRandomName('content');
        // 1. Open new html-area wizard, type the name and the initial text in the html-area:
        await studioUtils.selectSiteAndOpenNewWizard(SITE.displayName, appConst.contentTypes.HTML_AREA_0_1);
        await contentWizard.typeDisplayName(CONTENT_NAME);
        await htmlAreaForm.typeTextInHtmlArea('test1');
        await studioUtils.saveScreenshot('issue_1');
        // 2. Open Page widget in the Context Window and select the page controller:
        let pageInspectionPanel = new PageInspectionPanel();
        let wizardContextWindow = await contentWizard.openContextWindow();
        await wizardContextWindow.selectItemInWidgetSelector(appConst.WIDGET_SELECTOR_OPTIONS.PAGE);
        await pageInspectionPanel.selectPageTemplateOrController(CONTROLLER_NAME);
        await contentWizard.clickOnWizardStep('Page');
        // 3. Open the context menu of 'main' region in the Page step:
        await pageComponentsWizardStepForm.rightClickAndOpenContextMenu('main');
        // 4. Click on 'Insert' -> 'Part' menu item:
        await pageComponentsWizardStepForm.selectContextMenuItem(['Insert', 'Part']);
        await partInspectionPanel.waitForOpened();
        // 5. Type the name and select the filtered option (select the part):
        await partInspectionPanel.typeNameAndSelectPart(HTML_AREA_PART_NAME);
        // 6. Go to the html-area step and type the new text:
        await contentWizard.clickOnWizardStep('htmlarea0_1');
        await htmlAreaForm.typeTextInHtmlArea(TEST_TEXT);
        // 7. Save the content:
        await contentWizard.waitAndClickOnSave();
        await contentWizard.switchToLiveEditFrame();
        // 8. Verify that the text is updated in the Page Editor:
        await studioUtils.saveScreenshot('text_in_part_updated');
        let actualText = await liveFormPanel.getTextInPart();
        assert.equal(actualText, TEST_TEXT, `Text should be updated in 'Page Editor'`);
    });

    // Verifies (Case 1): https://github.com/enonic/app-contentstudio/issues/1487 Custom icon is overwritten with the default icon
    it(`GIVEN existing content with a part (custom icon) is opened WHEN the part has been duplicated THEN both parts should be displayed with the custom icon in PCV`, async () => {
        let contentWizard = new ContentWizard();
        let pageComponentView = new PageComponentView();
        // 1. Open the content:
        await studioUtils.selectAndOpenContentInWizard(CONTENT_NAME);
        // 2. Click on minimize-toggle, collapse the content form:
        await contentWizard.clickOnCollapseContentForm();
        // 3. Open the context menu and duplicate the existing part (the content is saved automatically):
        await pageComponentView.rightClickAndOpenContextMenu(HTML_AREA_PART_NAME);
        await pageComponentView.selectMenuItem(['Duplicate']);
        // 4. Verify that the custom icon is displayed in the initial and in the duplicated part:
        await studioUtils.saveScreenshot('verify_custom_icon');
        await pageComponentView.waitForItemWithCustomIcon(HTML_AREA_PART_NAME, 0);
        await pageComponentView.waitForItemWithCustomIcon(HTML_AREA_PART_NAME, 1);
    });

    // Verifies (Case 2): https://github.com/enonic/app-contentstudio/issues/1487 Custom icon is overwritten with the default icon
    it(`WHEN existing content with 2 parts (custom icon) is reopened THEN both parts should be displayed with the custom icon in PCV`, async () => {
        let contentWizard = new ContentWizard();
        let pageComponentView = new PageComponentView();
        // 1. Open the content:
        await studioUtils.selectAndOpenContentInWizard(CONTENT_NAME);
        // 2. Click on minimize-toggle, collapse the content form:
        await contentWizard.clickOnCollapseContentForm();
        // 3. Verify that the custom icon is displayed in each part:
        await pageComponentView.waitForItemWithCustomIcon(HTML_AREA_PART_NAME, 0);
        await pageComponentView.waitForItemWithCustomIcon(HTML_AREA_PART_NAME, 1);
    });

    // Verifies https://github.com/enonic/app-contentstudio/issues/1523 "Custom icon is overwritten with the default icon in Fragment wizard"
    it(`GIVEN existing content with parts is opened WHEN a part with custom icon has been saved as fragment AND the fragment opened THEN the custom icon should be displayed in the Page step of the fragment wizard`, async () => {
        let contentWizard = new ContentWizard();
        let pageComponentView = new PageComponentView();
        let fragmentInspectionPanel = new FragmentInspectionPanel();
        let pageComponentsWizardStepForm = new PageComponentsWizardStepForm();
        // 1. Open the content:
        await studioUtils.selectAndOpenContentInWizard(CONTENT_NAME);
        // 2. Click on minimize-toggle, collapse the content form:
        await contentWizard.clickOnCollapseContentForm();
        // 3. Open the context menu and click on 'Save as Fragment' menu item:
        await pageComponentView.rightClickAndOpenContextMenu(HTML_AREA_PART_NAME);
        await pageComponentView.clickOnMenuItem(appConst.COMPONENT_VIEW_MENU_ITEMS.SAVE_AS_FRAGMENT);
        // 4. Fragment Inspection panel gets opened, click on 'Edit Fragment' button:
        await fragmentInspectionPanel.waitForOpened();
        await fragmentInspectionPanel.clickOnEditFragmentButton();
        // 5. Switch to the fragment wizard (generated display name is 'Html Area Example'):
        await studioUtils.switchToContentTabWindow(HTML_AREA_PART_NAME);
        // 6. Go to the Page step and verify that the custom icon is displayed in the part:
        await contentWizard.clickOnWizardStep('Page');
        await pageComponentsWizardStepForm.waitForLoaded();
        await pageComponentsWizardStepForm.clickOnComponent(HTML_AREA_PART_NAME);
        await studioUtils.saveScreenshot('fragment_wizard_component_step');
        await pageComponentsWizardStepForm.waitForItemWithCustomIcon(HTML_AREA_PART_NAME);
        //7. Verify that expected part-descriptions should be displayed in the dialog:
        //let actualDescription = await pageComponentsWizardStepForm.getComponentDescription(HTML_AREA_PART_NAME);
        //assert.equal(actualDescription, HTML_AREA_PART_NAME, "Expected description should be present in the menu item");
    });

    // Verifies issue #7543: layout/part/text of the fragment should be preselected when nothing is selected in the Page Component view of a fragment.
    // If the item is selected and then clicked again, the descriptor stays selected in the Inspect panel.
    it(`GIVEN fragment created from a part is opened WHEN the part has been clicked in the Page step AND then clicked again THEN the part's descriptor should remain selected in the Part Inspection panel`, async () => {
        let pageComponentsWizardStepForm = new PageComponentsWizardStepForm();
        let partInspectionPanel = new PartInspectionPanel();
        let contentWizard = new ContentWizard();
        // 1. Open the fragment created from the part:
        await studioUtils.openContentAndSwitchToTabByDisplayName(PART_FRAGMENT_NAME, HTML_AREA_PART_NAME);
        // 2. Open Page widget in the Context Window, go to the Page step and click on the part:
        let contextWindow = await contentWizard.openContextWindow();
        await contextWindow.selectItemInWidgetSelector(appConst.WIDGET_SELECTOR_OPTIONS.PAGE);
        await contentWizard.clickOnWizardStep('Page');
        await pageComponentsWizardStepForm.clickOnComponent(HTML_AREA_PART_NAME);
        // 3. Verify that the part's descriptor is selected in the Part Inspection panel:
        let selectedOption = await partInspectionPanel.getDropdownSelectedOption();
        assert.equal(
            selectedOption,
            HTML_AREA_PART_NAME,
            'The part descriptor should be selected in the Part Inspection panel',
        );
        // 4. Click on the part again and verify that the descriptor remains selected:
        await pageComponentsWizardStepForm.clickOnComponent(HTML_AREA_PART_NAME);
        await studioUtils.saveScreenshot('part_fragment_wizard_inspect_panel');
        selectedOption = await partInspectionPanel.getDropdownSelectedOption();
        assert.equal(
            selectedOption,
            HTML_AREA_PART_NAME,
            'The part descriptor should remain selected after the second click',
        );
    });

    // Verifies https://github.com/enonic/app-contentstudio/issues/1523 Case 2
    it(`GIVEN existing content with a fragment (created from a part) is opened WHEN 'Detach from fragment' menu item has been clicked THEN both parts should be displayed with the custom icon in PCV`, async () => {
        let contentWizard = new ContentWizard();
        let pageComponentView = new PageComponentView();
        // 1. Open existing content with fragment and part:
        await studioUtils.selectAndOpenContentInWizard(CONTENT_NAME);
        // 2. Click on minimize-toggle, collapse the content form:
        await contentWizard.clickOnCollapseContentForm();
        // 3. Open the context menu of the fragment and click on 'Detach from fragment' menu item:
        await pageComponentView.rightClickAndOpenContextMenu(HTML_AREA_PART_NAME);
        await pageComponentView.clickOnMenuItem(appConst.COMPONENT_VIEW_MENU_ITEMS.DETACH_FROM_FRAGMENT);
        // 4. Verify that the custom icon is displayed in the detached part and in the second part:
        await pageComponentView.waitForItemWithCustomIcon(HTML_AREA_PART_NAME, 0);
        await pageComponentView.waitForItemWithCustomIcon(HTML_AREA_PART_NAME, 1);
    });

    it(`GIVEN a part has been selected in PCV WHEN the part has been removed THEN Page widget should remain selected AND 'Insert' panel should be loaded in the Context Window AND 'Save' button should be enabled`, async () => {
        let contentWizard = new ContentWizard();
        let pageComponentView = new PageComponentView();
        let partInspectionPanel = new PartInspectionPanel();
        let insertTab = new InsertablesPanel();
        let wizardContextWindow = new WizardContextWindow();
        // 1. Open the content:
        await studioUtils.selectAndOpenContentInWizard(CONTENT_NAME);
        // 2. Click on minimize-toggle, collapse the content form:
        await contentWizard.clickOnCollapseContentForm();
        // 3. Select the 'Html area' part:
        await pageComponentView.clickOnComponent(HTML_AREA_PART_NAME);
        // 4. Verify that 'Part Inspection Panel' is loaded:
        await partInspectionPanel.waitForOpened();
        // 5. Open the context menu and click on 'Remove' menu item in PCV:
        await pageComponentView.rightClickAndOpenContextMenu(HTML_AREA_PART_NAME);
        await pageComponentView.clickOnMenuItem(appConst.COMPONENT_VIEW_MENU_ITEMS.REMOVE);
        // 6. Verify that Page widget remains selected in the Context Window after removing the part:
        let selectedWidget = await wizardContextWindow.getSelectedOptionInWidgetSelectorDropdown();
        assert.equal(
            selectedWidget,
            appConst.WIDGET_SELECTOR_OPTIONS.PAGE,
            `Page widget should remain selected after removing the part`,
        );
        // 7. Verify that 'Save' button gets enabled:
        await contentWizard.waitForSaveButtonEnabled();
        // 8. Verify that 'Insert' panel with 4 items is opened in the Context Window:
        let items = await insertTab.getItems();
        assert.equal(items.length, 4, 'Four items should be present in the Insert panel');
    });

    it(`GIVEN new page template with a text component is saved WHEN the context menu of the text component has been opened THEN 'Save as Fragment' and 'Save as Template' menu items should not be present in the menu`, async () => {
        let contentWizard = new ContentWizard();
        let pageComponentView = new PageComponentView();
        let textComponentInspectionPanel = new TextComponentInspectionPanel();
        // 1. Open new page template wizard, fill in the data and select the controller:
        let templateName = contentBuilder.generateRandomName('template');
        TEMPLATE = contentBuilder.buildPageTemplate(templateName, 'Site', CONTROLLER_NAME);
        await studioUtils.doOpenPageTemplateWizard(SITE.displayName);
        await contentWizard.typeData(TEMPLATE);
        await contentWizard.selectOptionInPreviewWidget(appConst.PREVIEW_WIDGET.ENONIC_RENDERING);
        let pageInspectionPanel = new PageInspectionPanel();
        let contextWindow = await contentWizard.openContextWindow();
        await contextWindow.selectItemInWidgetSelector(appConst.WIDGET_SELECTOR_OPTIONS.PAGE);
        await pageInspectionPanel.selectPageTemplateOrController(TEMPLATE.data.controllerDisplayName);
        // 2. Click on minimize-toggle, collapse the content form:
        await contentWizard.clickOnCollapseContentForm();
        // 3. Open the context menu of 'main' region:
        await pageComponentView.rightClickAndOpenContextMenu('main');
        // 4. Insert a text component, type the text and save the template:
        await pageComponentView.selectContextMenuItem([
            appConst.COMPONENT_VIEW_MENU_ITEMS.INSERT,
            appConst.PCV_MENU_ITEM.TEXT,
        ]);
        await textComponentInspectionPanel.waitForOpened();
        await textComponentInspectionPanel.clickInTextArea();
        await textComponentInspectionPanel.typeTextInEditor('test text');
        await contentWizard.waitAndClickOnSave();
        // 5. Open the context menu of the text component:
        await pageComponentView.rightClickAndOpenContextMenu('test text');
        await studioUtils.saveScreenshot('fragment-template-context-menu');
        // 6. Verify that 'Save as Fragment' menu item is not displayed in the menu:
        // Verifies the bug https://github.com/enonic/app-contentstudio/issues/10943
        await pageComponentView.waitForMenuItemNotDisplayed(appConst.COMPONENT_VIEW_MENU_ITEMS.SAVE_AS_FRAGMENT);
        // 7. Verify that 'Save as Template' menu item is not displayed in the menu:
        await pageComponentView.waitForMenuItemNotDisplayed(appConst.COMPONENT_VIEW_MENU_ITEMS.SAVE_AS_TEMPLATE);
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
