/**
 * Created on 07.03.2025  updated on 16.06.2026
 */
const assert = require('node:assert');
const webDriverHelper = require('../../libs/WebDriverHelper');
const studioUtils = require('../../libs/studio.utils.js');
const ContentWizard = require('../../page_objects/wizardpanel/content.wizard.panel');
const contentBuilder = require('../../libs/content.builder');
const appConst = require('../../libs/app_const');
const LiveFormPanel = require('../../page_objects/wizardpanel/liveform/live.form.panel');
const PageComponentsWizardStepForm = require('../../page_objects/wizardpanel/wizard-step-form/page.components.wizard.step.form');
const LayoutInspectionPanel = require('../../page_objects/wizardpanel/liveform/inspection/layout.inspection.panel');
const PartInspectionPanel = require('../../page_objects/wizardpanel/liveform/inspection/part.inspection.panel');
const FragmentInspectionPanel = require('../../page_objects/wizardpanel/liveform/inspection/fragment.inspection.panel');

describe('insert.part.in.layout.spec - test for parts in a layout', function () {
    this.timeout(appConst.SUITE_TIMEOUT);

    if (typeof browser === 'undefined') {
        webDriverHelper.setupBrowser();
    }

    let SITE;
    const CONTROLLER_NAME = appConst.CONTROLLER_NAME.MAIN_REGION;
    const LAYOUT_3_COL = appConst.LAYOUT_NAME.COL_3;

    it(`GIVEN a valid part has been inserted in the left region of '3-col' layout WHEN a part with required config has been inserted in the center region THEN red icon should be displayed only for the second part in 'Page' wizard step`, async () => {
        let contentWizard = new ContentWizard();
        let pageComponentsWizardStepForm = new PageComponentsWizardStepForm();
        let layoutInspectionPanel = new LayoutInspectionPanel();
        let partInspectionPanel = new PartInspectionPanel();
        let displayName = contentBuilder.generateRandomName('site');
        SITE = contentBuilder.buildSite(
            displayName,
            null,
            [appConst.TEST_APPS_NAME.APP_CONTENT_TYPES, appConst.TEST_APPS_NAME.MY_FIRST_APP],
            CONTROLLER_NAME,
        );
        await studioUtils.doAddSiteByApi(SITE);
        // 1. Add a new site by API, open it and go to 'Page' wizard step:
        await studioUtils.selectContentAndOpenWizard(SITE.displayName);
        await contentWizard.clickOnWizardStep('Page');
        // 2. Open the context menu for 'main' region and insert '3-col' layout, the site should be automatically saved:
        await pageComponentsWizardStepForm.rightClickAndOpenContextMenu('main');
        await pageComponentsWizardStepForm.selectContextMenuItem(['Insert', 'Layout']);
        await layoutInspectionPanel.waitForOpened();
        await layoutInspectionPanel.typeNameAndSelectLayout(LAYOUT_3_COL);
        await contentWizard.waitForNotificationMessage();
        // 3. Insert the first part (valid, without required inputs in the config) in the left region of the layout:
        await pageComponentsWizardStepForm.rightClickAndOpenContextMenu(appConst.LAYOUT_REGION.LEFT);
        await pageComponentsWizardStepForm.selectContextMenuItem(['Insert', 'Part']);
        await partInspectionPanel.waitForOpened();
        await partInspectionPanel.typeNameAndSelectPart(appConst.PART_NAME.CONTENT_TYPES_CITIES_DISTANCE_FACET);
        // 4. Verify that red icon is not displayed for the valid part in 'Page' wizard step:
        let isInvalid = await pageComponentsWizardStepForm.isComponentInvalid(
            appConst.PART_NAME.CONTENT_TYPES_CITIES_DISTANCE_FACET,
        );
        assert.ok(isInvalid === false, 'The part should be valid');
        // 5. Insert the second part (invalid, its config has a required input) in the center region of the layout:
        await pageComponentsWizardStepForm.rightClickAndOpenContextMenu(appConst.LAYOUT_REGION.CENTER);
        await pageComponentsWizardStepForm.selectContextMenuItem(['Insert', 'Part']);
        await partInspectionPanel.waitForOpened();
        await partInspectionPanel.typeNameAndSelectPart(appConst.PART_NAME.MY_FIRST_APP_CITY_CREATION);
        // 6. Verify that red icon is displayed beside the second part in 'Page' wizard step:
        isInvalid = await pageComponentsWizardStepForm.isComponentInvalid(
            appConst.PART_NAME.MY_FIRST_APP_CITY_CREATION,
        );
        await studioUtils.saveScreenshot('part_in_layout_invalid');
        assert.ok(isInvalid, 'The part should be displayed as invalid');
    });

    // Verifies the bug - Wrong descriptor is loaded when clicking on part/layout #8241
    // https://github.com/enonic/app-contentstudio/issues/8241
    // The bug is reproduced only when the layout is collapsed in the components tree and the part is clicked on the page.
    it(`GIVEN existing site with parts in a layout is reopened AND the layout is collapsed in 'Page' wizard step WHEN the valid part has been clicked in 'Live Edit' THEN its own descriptor should be loaded in Part Inspection panel AND red icon should not be displayed for the part`, async () => {
        let contentWizard = new ContentWizard();
        let pageComponentsWizardStepForm = new PageComponentsWizardStepForm();
        let liveFormPanel = new LiveFormPanel();
        let partInspectionPanel = new PartInspectionPanel();
        const VALID_PART_NAME = appConst.PART_NAME.CONTENT_TYPES_CITIES_DISTANCE_FACET;
        // 1. Reopen the site and go to 'Page' wizard step, the layout is collapsed after reopening - do not expand it:
        await studioUtils.selectContentAndOpenWizard(SITE.displayName);
        await contentWizard.clickOnWizardStep('Page');
        await pageComponentsWizardStepForm.waitForItemDisplayed(LAYOUT_3_COL);
        // 2. Click on the valid part on the page in 'Live Edit' (not in the components tree):
        await contentWizard.switchToLiveEditFrame();
        await liveFormPanel.clickOnPartComponentByName('Cities distances');
        await liveFormPanel.switchToParentFrame();
        // 3. Verify that the descriptor of the clicked part is loaded in Part Inspection panel:
        await partInspectionPanel.waitForOpened();
        let selectedPart = await partInspectionPanel.getDropdownSelectedOption();
        await studioUtils.saveScreenshot('part_clicked_layout_collapsed');
        assert.equal(selectedPart, VALID_PART_NAME, 'The clicked part should be selected in Part Inspection panel');
        // 4. Verify that the part gets shown in the components tree and red icon is not displayed for it:
        let isInvalid = await pageComponentsWizardStepForm.isComponentInvalid(VALID_PART_NAME);
        assert.ok(isInvalid === false, 'The valid part should not be displayed as invalid after clicking on it');
    });

    // Verifies the bug - Fragment created from an invalid part is not marked as invalid in Page Component View #11533
    // https://github.com/enonic/app-contentstudio/issues/11533
    it(`GIVEN existing site with an invalid part in a layout is opened WHEN the part has been saved as fragment THEN red icon should be displayed for the fragment in 'Page' wizard step AND the site should remain invalid AND the part should be invalid in the fragment-wizard`, async () => {
        let contentWizard = new ContentWizard();
        let pageComponentsWizardStepForm = new PageComponentsWizardStepForm();
        let fragmentInspectionPanel = new FragmentInspectionPanel();
        const INVALID_PART_NAME = appConst.PART_NAME.MY_FIRST_APP_CITY_CREATION;
        // 1. Open the existing site and go to 'Page' wizard step:
        await studioUtils.selectContentAndOpenWizard(SITE.displayName);
        await contentWizard.clickOnWizardStep('Page');
        // The layout is collapsed after reopening the site, click on the expander icon to show its parts:
        await pageComponentsWizardStepForm.expandItem(LAYOUT_3_COL);
        // 2. Open the context menu for the invalid part and click on 'Save as Fragment' menu item:
        await pageComponentsWizardStepForm.rightClickAndOpenContextMenu(INVALID_PART_NAME);
        await pageComponentsWizardStepForm.clickOnMenuItem(appConst.COMPONENT_VIEW_MENU_ITEMS.SAVE_AS_FRAGMENT);
        // 3. Fragment Inspection panel should be loaded, the part gets replaced with the fragment in 'Page' wizard step:
        await fragmentInspectionPanel.waitForOpened();
        let fragments = await pageComponentsWizardStepForm.getFragmentsDisplayName();
        assert.ok(fragments.includes(INVALID_PART_NAME), `The fragment should be displayed in 'Page' wizard step`);
        // 4. Verify that red icon remains displayed for the fragment in 'Page' wizard step:
        let isInvalid = await pageComponentsWizardStepForm.isComponentInvalid(INVALID_PART_NAME);
        await studioUtils.saveScreenshot('invalid_part_saved_as_fragment');
        assert.ok(isInvalid, 'The fragment created from the invalid part should be displayed as invalid');
        // 5. Verify that the site remains invalid - red icon is displayed in the wizard toolbar and in 'Page' tab:
        await contentWizard.waitUntilInvalidIconAppears();
        await contentWizard.waitForRedIconInTab('Page');
        // 6. Click on 'Edit Fragment' button and switch to the fragment-wizard in the new browser tab:
        await fragmentInspectionPanel.clickOnEditFragmentButton();
        await studioUtils.doSwitchToNewWizard();
        // 7. Verify that red icon is displayed for the part in 'Page' wizard step of the fragment-wizard:
        await contentWizard.clickOnWizardStep('Page');
        isInvalid = await pageComponentsWizardStepForm.isComponentInvalid(INVALID_PART_NAME);
        await studioUtils.saveScreenshot('invalid_fragment_wizard');
        assert.ok(isInvalid, 'The part should be displayed as invalid in the fragment-wizard');
    });

    // Verifies the bug - Components tree context menu stays open when page editor menu is opened #11662
    // https://github.com/enonic/app-contentstudio/issues/11662
    it(`GIVEN context menu has been opened for a component in 'Page' wizard step WHEN context menu has been opened for a part in 'Live Edit' THEN the menu in 'Page' wizard step should be closed AND the menu with expected items should be displayed in 'Live Edit'`, async () => {
        let contentWizard = new ContentWizard();
        let pageComponentsWizardStepForm = new PageComponentsWizardStepForm();
        let liveFormPanel = new LiveFormPanel();
        const EXPECTED_PART_MENU_ITEMS = [
            appConst.COMPONENT_VIEW_MENU_ITEMS.SELECT_PARENT,
            appConst.COMPONENT_VIEW_MENU_ITEMS.INSERT,
            appConst.COMPONENT_VIEW_MENU_ITEMS.INSPECT,
            appConst.COMPONENT_VIEW_MENU_ITEMS.RESET,
            appConst.COMPONENT_VIEW_MENU_ITEMS.REMOVE,
            appConst.COMPONENT_VIEW_MENU_ITEMS.DUPLICATE,
            appConst.COMPONENT_VIEW_MENU_ITEMS.SAVE_AS_FRAGMENT,
        ];
        // 1. Open the existing site, go to 'Page' wizard step and expand the layout:
        await studioUtils.selectContentAndOpenWizard(SITE.displayName);
        await contentWizard.clickOnWizardStep('Page');
        await pageComponentsWizardStepForm.expandItem(LAYOUT_3_COL);
        // 2. Open the context menu for the second component in the components tree and do not close it:
        await pageComponentsWizardStepForm.rightClickAndOpenContextMenu(appConst.PART_NAME.MY_FIRST_APP_CITY_CREATION);
        // 3. Open the context menu for the first part in 'Live Edit':
        await contentWizard.switchToLiveEditFrame();
        await liveFormPanel.doRightClickOnPartComponent('Cities distances');
        // 4. Verify that the context menu is displayed in 'Live Edit' and its items are correct:
        let menuItems = await liveFormPanel.getItemViewContextMenuItems();
        await liveFormPanel.switchToParentFrame();
        await studioUtils.saveScreenshot('tree_menu_closed_live_edit_menu_opened');
        assert.deepEqual(
            menuItems,
            EXPECTED_PART_MENU_ITEMS,
            `Expected items should be displayed in the part's context menu`,
        );
        // 5. Verify that the context menu in the components tree gets closed:
        await pageComponentsWizardStepForm.waitForContextMenuNotDisplayed();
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
