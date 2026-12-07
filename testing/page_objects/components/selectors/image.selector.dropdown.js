/**
 * Created on 08.01.2024 updated 21.04.2026
 */
const appConst = require('../../../libs/app_const');
const BaseDropdown = require('./base.dropdown');
const { DROPDOWN, TREE_GRID } = require('../../../libs/elements');

const XPATH = {
    dataComponentDiv: "//div[@data-component='ImageSelectorDropdown']",
    imageByDisplayNameInTreeMode: (displayName) =>
        `//div[@role='treeitem']//div[@data-component='ContentLabel' and descendant::span[text()='${displayName}']]`,
    statusBadgeByDisplayNameInTreeMode: (displayName) =>
        `//div[@data-component='TreeList.RowContent']//div[@data-component='ListItem' and descendant::div[@data-component='ContentLabel']//span[text()='${displayName}']]` +
        `//span[@data-component='StatusBadge']`,
};

class ImageSelectorDropdown extends BaseDropdown {
    constructor(parentElementXpath) {
        super();
        this._container = parentElementXpath;
    }

    get container() {
        return this._container;
    }

    get dataComponentDiv() {
        return "//div[@data-component='ImageSelector']";
    }

    get uploadButton() {
        return this.dataComponentDiv + DROPDOWN.SELECTOR_UPLOAD_BUTTON;
    }

    async waitForUploadButtonDisplayed() {
        await this.waitForElementDisplayed(this.uploadButton);
    }

    async waitForUploadButtonEnabled() {
        return await this.waitForElementEnabled(this.uploadButton);
    }

    async selectFilteredImageInFlatMode(imageDisplayName) {
        try {
            await this.clickOnOptionByDisplayName(imageDisplayName);
        } catch (err) {
            await this.handleError(
                `ImageSelectorDropdown - Error during selecting the option: ${imageDisplayName} in flat mode`,
                'err_img_selector_flat',
                err,
            );
        }
    }

    // Overrides BaseDropdown: v6 image items use span.font-semibold inside ImageSelectorItemView
    async clickOnOptionByDisplayName(displayName) {
        try {
            let locator = `//div[@data-component='ImageSelectorItemView' and descendant::span[contains(@class,'font-semibold') and text()='${displayName}']]`;
            await this.waitForElementDisplayed(locator);
            await this.clickOnElement(locator);
        } catch (err) {
            await this.handleError(
                `ImageSelectorDropdown - tried to click on option: ${displayName}`,
                'err_click_img_option',
                err,
            );
        }
    }

    async clickOnImageInDropdownListTreeMode(imageDisplayName) {
        let locator = XPATH.imageByDisplayNameInTreeMode(imageDisplayName);
        await this.waitForElementDisplayed(locator);
        await this.clickOnElement(locator);
    }

    // Gets all content-statuses in the expanded dropdown list (tree mode)
    async getImagesStatusInOptions() {
        const locator = `//div[@role='treeitem']` + TREE_GRID.CONTENT_STATUS;
        await this.waitForElementDisplayed(locator);
        return await this.getTextInDisplayedElements(locator);
    }

    // Gets the content status ('Offline', 'Online', ...) by displayName in the expanded dropdown list (tree mode)
    async getTreeModeContentStatus(displayName) {
        try {
            let locator = XPATH.statusBadgeByDisplayNameInTreeMode(displayName);
            await this.waitForElementDisplayed(locator);
            return await this.getText(locator);
        } catch (err) {
            await this.handleError(
                `ImageSelectorDropdown - tried to get the status of the option: ${displayName} in tree mode`,
                'err_img_selector_tree_status',
                err,
            );
        }
    }

    async getOptionsDisplayNameInTreeMode() {
        const locator = DROPDOWN.CONTENT_LABEL_OPTIONS_NAME;
        await this.waitForElementDisplayed(locator);
        await this.pause(500);
        return await this.getTextInDisplayedElements(locator);
    }

    async getImageItemsPathsInFlatMode() {
        const locator = `//div[@data-component='ImageSelectorItemView']//bdi`;
        await this.waitForElementDisplayed(locator);
        return await this.getTextInDisplayedElements(locator);
    }

    async getOptionsDisplayNameInFlatMode() {
        const locator = `//div[@data-component='ImageSelectorItemView']//span[contains(@class,'font-semibold') and contains(@class,'text-base')]`;
        await this.waitForElementDisplayed(locator);
        await this.pause(500);
        return await this.getTextInDisplayedElements(locator);
    }
}

module.exports = ImageSelectorDropdown;
