/**
 * Created on 16.12.2026
 */
const BasePublicationStep = require('./base.publication.step');
const appConst = require('../../libs/app_const');
const { BUTTONS, DIALOG_ITEMS } = require('../../libs/elements');
const DependantsControls = require('../issue/dependant.controls');
const DiffStatusBadge = require('../components/diff.status.badge');

const XPATH = {
    readyEntry: "//div[@data-component='PublicationReadyEntry']",
    inProgressWarning: "//div[@data-component='PublicationInProgressWarning']",
    invalidWarning: "//div[@data-component='PublicationInvalidWarning']",
    permissionsWarning: "//div[@data-component='PublicationPermissionsWarning']",
    nothingToPublishWarning: "//div[@data-component='PublicationNothingToPublishWarning']",
    failedWarning: "//div[@data-component='PublicationFailedWarning']",
    resolvingItemsEntry: "//div[@data-component='StatusBarEntry' and contains(.,'Resolving items')]",
    entryText: "//span[contains(@class,'font-semibold')]",
    contentButton: "//button[@data-component='ContentButton']",
    allDependenciesExcludedMessage:
        DIALOG_ITEMS.SECONDARY_DATA_COMPONENT_DIV + "[contains(.,'All dependencies are excluded and hidden.')]",
    itemStatusText: "//span[@data-component='PublicationItemStatus']//span[contains(@class,'truncate')]",
    itemStatusIcon: "//span[@data-component='PublicationItemStatus']//*[name()='svg' and @data-component='StatusIcon']",
};

// The first step in the Publication Wizard: '1. Items'
class ItemsPublicationStep extends BasePublicationStep {
    constructor() {
        super('items', '1. Items');
        // 'All' checkbox, Show/Hide excluded, Apply/Cancel selection, checkboxes of the dependent items:
        this.dependantsControls = new DependantsControls(this.container);
    }

    get publishNowButton() {
        return this.container + XPATH.readyEntry + BUTTONS.buttonStatusBar('Publish now');
    }

    get markAsReadyButton() {
        return this.container + XPATH.inProgressWarning + BUTTONS.buttonStatusBar('Mark as ready');
    }

    get excludeItemsInProgressButton() {
        return this.container + XPATH.inProgressWarning + BUTTONS.buttonStatusBar('Exclude');
    }

    get excludeInvalidItemsButton() {
        return this.container + XPATH.invalidWarning + BUTTONS.buttonStatusBar('Exclude');
    }

    get excludeNotPublishableItemsButton() {
        return this.container + XPATH.permissionsWarning + BUTTONS.buttonStatusBar('Exclude');
    }

    get retryButton() {
        return this.container + XPATH.failedWarning + BUTTONS.buttonStatusBar('Retry');
    }

    get includeChildrenCheckbox() {
        return this.container + DIALOG_ITEMS.PRIMARY_DATA_COMPONENT + DIALOG_ITEMS.INCLUDE_CHILDREN_CHECKBOX;
    }

    mainItemRow(displayName) {
        return this.container + DIALOG_ITEMS.mainItemDivByName(displayName);
    }

    mainItemCheckboxLabel(displayName) {
        return (
            this.container + DIALOG_ITEMS.PRIMARY_DATA_COMPONENT + DIALOG_ITEMS.contentCheckboxLabelByName(displayName)
        );
    }

    mainItemCheckboxInput(displayName) {
        return (
            this.container + DIALOG_ITEMS.PRIMARY_DATA_COMPONENT + DIALOG_ITEMS.contentCheckboxInputByName(displayName)
        );
    }

    dependantItemRow(displayName) {
        return this.container + DIALOG_ITEMS.SECONDARY_DATA_COMPONENT_DIV + DIALOG_ITEMS.contentRowByName(displayName);
    }

    async waitForLoaded() {
        await super.waitForLoaded();
        return await this.waitForItemsResolved();
    }

    // 'Resolving items...' is displayed while the dependencies are being loaded:
    async waitForItemsResolved() {
        try {
            return await this.waitForElementNotDisplayed(
                this.container + XPATH.resolvingItemsEntry,
                appConst.longTimeout,
            );
        } catch (err) {
            await this.handleError('Items step, items should be resolved', 'err_items_step_resolving', err);
        }
    }

    async waitForReadyForPublishingTextDisplayed() {
        try {
            let locator = this.container + XPATH.readyEntry + "//span[text()='Content is ready for publishing']";
            return await this.waitForElementDisplayed(locator);
        } catch (err) {
            await this.handleError(
                "Items step, 'Content is ready for publishing' should be displayed",
                'err_items_step_ready_entry',
                err,
            );
        }
    }

    async waitForReadyForPublishingTextNotDisplayed() {
        return await this.waitForElementNotDisplayed(this.container + XPATH.readyEntry);
    }

    async waitForNothingToPublishWarningDisplayed() {
        try {
            return await this.waitForElementDisplayed(this.container + XPATH.nothingToPublishWarning);
        } catch (err) {
            await this.handleError(
                "Items step, 'No items to publish' should be displayed",
                'err_items_step_nothing_to_publish',
                err,
            );
        }
    }

    // The message is displayed after clicking on 'Hide excluded' when all the dependencies are excluded:
    async waitForAllDependenciesExcludedMessageDisplayed() {
        try {
            return await this.waitForElementDisplayed(this.container + XPATH.allDependenciesExcludedMessage);
        } catch (err) {
            await this.handleError(
                "Items step, 'All dependencies are excluded and hidden.' should be displayed",
                'err_items_step_all_excluded',
                err,
            );
        }
    }

    // Returns the number from 'In progress (4)' with the brackets: '(4)'
    async getNumberOfInProgressItems() {
        let text = await this.getEntryText(XPATH.inProgressWarning);
        return text.replace('In progress', '').trim();
    }

    // Returns the number from 'Invalid (4)' with the brackets: '(4)'
    async getNumberOfInvalidItems() {
        let text = await this.getEntryText(XPATH.invalidWarning);
        return text.replace('Invalid', '').trim();
    }

    // Returns the number from 'Cannot publish (4)' with the brackets: '(4)'
    async getNumberOfNotPublishableItems() {
        let text = await this.getEntryText(XPATH.permissionsWarning);
        return text.replace('Cannot publish', '').trim();
    }

    async getEntryText(entryLocator) {
        let locator = this.container + entryLocator + XPATH.entryText;
        await this.waitForElementDisplayed(locator);
        return await this.getText(locator);
    }

    // 'Publish now' in the status entry publishes the items and skips the next steps:
    async waitForPublishNowButtonDisplayed() {
        try {
            return await this.waitForElementDisplayed(this.publishNowButton);
        } catch (err) {
            await this.handleError(
                "Items step, 'Publish now' button should be displayed",
                'err_items_step_publish_now_btn',
                err,
            );
        }
    }

    async waitForPublishNowButtonEnabled() {
        try {
            await this.waitForElementDisplayed(this.publishNowButton);
            return await this.waitForElementEnabled(this.publishNowButton);
        } catch (err) {
            await this.handleError(
                "Items step, 'Publish now' button should be enabled",
                'err_items_step_publish_now_btn_enabled',
                err,
            );
        }
    }

    // Returns the number from 'Publish now (2)', or an empty string when the button has no number (single item)
    async getNumberItemsToPublish() {
        await this.waitForPublishNowButtonDisplayed();
        let text = await this.getText(this.publishNowButton);
        let match = text.match(/\((\d+)\)/);
        return match ? match[1] : '';
    }

    async waitForPublishNowButtonNotDisplayed() {
        try {
            return await this.waitForElementNotDisplayed(this.publishNowButton);
        } catch (err) {
            await this.handleError(
                "Items step, 'Publish now' button should not be displayed",
                'err_items_step_publish_now_btn',
                err,
            );
        }
    }

    async clickOnPublishNowButton() {
        try {
            await this.waitForPublishNowButtonDisplayed();
            await this.clickOnElement(this.publishNowButton);
            return await this.pause(500);
        } catch (err) {
            await this.handleError(
                "Items step, click on 'Publish now' button",
                'err_items_step_click_publish_now',
                err,
            );
        }
    }

    async waitForMarkAsReadyButtonDisplayed() {
        try {
            return await this.waitForElementDisplayed(this.markAsReadyButton);
        } catch (err) {
            await this.handleError(
                "Items step, 'Mark as ready' button should be displayed",
                'err_items_step_mark_as_ready_btn',
                err,
            );
        }
    }

    async waitForMarkAsReadyButtonNotDisplayed() {
        try {
            return await this.waitForElementNotDisplayed(this.markAsReadyButton);
        } catch (err) {
            await this.handleError(
                "Items step, 'Mark as ready' button should not be displayed",
                'err_items_step_mark_as_ready_btn',
                err,
            );
        }
    }

    async clickOnMarkAsReadyButton() {
        try {
            await this.waitForMarkAsReadyButtonDisplayed();
            await this.clickOnElement(this.markAsReadyButton);
            return await this.pause(700);
        } catch (err) {
            await this.handleError(
                "Items step, click on 'Mark as ready' button",
                'err_items_step_click_mark_as_ready',
                err,
            );
        }
    }

    async waitForExcludeItemsInProgressButtonDisplayed() {
        return await this.waitForElementDisplayed(this.excludeItemsInProgressButton);
    }

    async waitForExcludeItemsInProgressButtonNotDisplayed() {
        return await this.waitForElementNotDisplayed(this.excludeItemsInProgressButton);
    }

    async clickOnExcludeItemsInProgressButton() {
        try {
            await this.waitForExcludeItemsInProgressButtonDisplayed();
            await this.clickOnElement(this.excludeItemsInProgressButton);
            return await this.pause(500);
        } catch (err) {
            await this.handleError(
                "Items step, click on 'Exclude' button for items in progress",
                'err_items_step_exclude_in_progress',
                err,
            );
        }
    }

    async waitForExcludeInvalidItemsButtonDisplayed() {
        return await this.waitForElementDisplayed(this.excludeInvalidItemsButton);
    }

    async waitForExcludeInvalidItemsButtonNotDisplayed() {
        return await this.waitForElementNotDisplayed(this.excludeInvalidItemsButton);
    }

    async clickOnExcludeInvalidItemsButton() {
        try {
            await this.waitForExcludeInvalidItemsButtonDisplayed();
            await this.clickOnElement(this.excludeInvalidItemsButton);
            return await this.pause(500);
        } catch (err) {
            await this.handleError(
                "Items step, click on 'Exclude' button for invalid items",
                'err_items_step_exclude_invalid',
                err,
            );
        }
    }

    async clickOnExcludeNotPublishableItemsButton() {
        try {
            await this.waitForElementDisplayed(this.excludeNotPublishableItemsButton);
            await this.clickOnElement(this.excludeNotPublishableItemsButton);
            return await this.pause(500);
        } catch (err) {
            await this.handleError(
                "Items step, click on 'Exclude' button for items without publish permission",
                'err_items_step_exclude_not_publishable',
                err,
            );
        }
    }

    async clickOnRetryButton() {
        try {
            await this.waitForElementDisplayed(this.retryButton);
            await this.clickOnElement(this.retryButton);
            return await this.pause(500);
        } catch (err) {
            await this.handleError("Items step, click on 'Retry' button", 'err_items_step_retry_btn', err);
        }
    }

    // Returns display names of the main items ('SplitList.Primary' grid):
    async getMainItemsDisplayName() {
        let locator =
            this.container +
            DIALOG_ITEMS.PRIMARY_DATA_COMPONENT +
            DIALOG_ITEMS.CONTENT_ROW +
            DIALOG_ITEMS.ITEMS_NAME_SPAN;
        await this.waitForElementDisplayed(locator);
        return await this.getTextInDisplayedElements(locator);
    }

    // Opens the content in a new browser tab:
    async clickOnMainItemAndSwitchToWizard(displayName) {
        try {
            let locator = this.mainItemRow(displayName) + XPATH.contentButton;
            await this.waitForElementDisplayed(locator);
            await this.clickOnElement(locator);
            await this.pause(1000);
            return await this.getBrowser().switchWindow(displayName);
        } catch (err) {
            await this.handleError(`Items step, click on the item '${displayName}'`, 'err_items_step_open_item', err);
        }
    }

    async clickOnMainItemCheckbox(displayName) {
        try {
            let locator = this.mainItemCheckboxLabel(displayName);
            await this.waitForElementDisplayed(locator);
            await this.clickOnElement(locator);
            return await this.pause(400);
        } catch (err) {
            await this.handleError(
                `Items step, click on the checkbox of the item '${displayName}'`,
                'err_items_step_item_checkbox',
                err,
            );
        }
    }

    async isMainItemCheckboxSelected(displayName) {
        await this.waitForElementDisplayed(this.mainItemCheckboxLabel(displayName));
        return await this.isSelected(this.mainItemCheckboxInput(displayName));
    }

    // The checkbox of the last included item is disabled:
    async isMainItemCheckboxEnabled(displayName) {
        await this.waitForElementDisplayed(this.mainItemCheckboxLabel(displayName));
        let ariaDisabled = await this.getAttribute(this.mainItemCheckboxInput(displayName), 'aria-disabled');
        return ariaDisabled !== 'true';
    }

    // Returns the publish status of the main item, e.g. 'Offline New'
    async getContentStatus(displayName) {
        let diffStatusBadge = new DiffStatusBadge(this.mainItemRow(displayName));
        return await diffStatusBadge.getStatusText();
    }

    // Returns 'Ready', 'In progress', 'Invalid', 'Cannot publish' or e.g. '2 blockers'
    async getItemReadiness(displayName) {
        let locator = this.mainItemRow(displayName) + XPATH.itemStatusText;
        await this.waitForElementDisplayed(locator);
        return await this.getText(locator);
    }

    // Returns statuses of the icons in the 'SplitList.Primary' row: e.g. ['invalid'], ['ready'] or ['invalid', 'in-progress']
    async getItemStatusIcons(displayName) {
        try {
            let locator = this.mainItemRow(displayName) + XPATH.itemStatusIcon;
            await this.waitForElementDisplayed(locator);
            let icons = await this.getDisplayedElements(locator);
            let statuses = [];
            for (let icon of icons) {
                statuses.push(await icon.getAttribute('data-status'));
            }
            return statuses;
        } catch (err) {
            await this.handleError(
                `Items step, get status icons of the item '${displayName}'`,
                'err_items_step_status_icons',
                err,
            );
        }
    }

    async isIncludeChildrenCheckboxDisplayed() {
        return await this.isElementDisplayed(this.includeChildrenCheckbox);
    }

    async clickOnIncludeChildrenCheckbox() {
        try {
            await this.waitForElementDisplayed(this.includeChildrenCheckbox);
            await this.clickOnElement(this.includeChildrenCheckbox);
            return await this.pause(700);
        } catch (err) {
            await this.handleError(
                "Items step, click on 'Include child items' checkbox",
                'err_items_step_include_children',
                err,
            );
        }
    }

    // Returns the publish status of the dependent item, e.g. 'Offline New'
    async getDependantContentStatus(displayName) {
        let diffStatusBadge = new DiffStatusBadge(this.dependantItemRow(displayName));
        return await diffStatusBadge.getStatusText();
    }

    async getDependantItemReadiness(displayName) {
        let locator = this.dependantItemRow(displayName) + XPATH.itemStatusText;
        await this.waitForElementDisplayed(locator);
        return await this.getText(locator);
    }
}

module.exports = ItemsPublicationStep;
