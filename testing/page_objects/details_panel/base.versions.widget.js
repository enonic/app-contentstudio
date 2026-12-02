/**
 * Created on 04/07/2018. updated on 12.05.2026
 */
const Page = require('../page');
const appConst = require('../../libs/app_const');
const { BUTTONS } = require('../../libs/elements');

const xpath = {
    extensionViewDiv: "//div[@data-component='VersionsWidget']",
    versionsListComponent: "//div[@data-component='VersionsListContent']",
    versionsListItemComponent: "//div[@data-component='VersionsListItem']",
    versionsListItemByName: (name) => {
        return `//div[@data-component='VersionsListItem' and descendant::span[contains(.,'${name}')]]`;
    },
    versionItemExpanded: "//div[@data-component='VersionsListItem' and descendant::button[@aria-label='Restore']]",
    // Publish message is rendered only in the expanded item, as its direct child (see VersionsListItem.tsx):
    publishMessageDiv: "/div[contains(@class,'text-sm') and contains(@class,'font-normal')]",
    selectionToolbar: "//div[@data-component='VersionSelectionToolbar']",
    // Selection checkbox inside a version item (relative locator, the input itself is hidden):
    versionCheckboxDiv: ".//div[@data-component='Checkbox']",
    showAllActivitiesSection: "//div[@data-component='VersionsShowAllActivitiesSection']",
    // The checkbox input is visually hidden ('sr-only'), so it can be clicked only through its label:
    checkboxLabel: "//div[@data-component='Checkbox']//label",
    // Publish status of a version item, the only text in the item that is truncated
    // ('Online', 'Expired' or 'Scheduled', see VersionItemPublishStatus.tsx):
    versionItemStatusDiv: ".//div[contains(@class,'truncate')]",
    // A version that is published but is not the online one gets this icon instead of the text status:
    versionItemStatusIcon: ".//*[name()='svg' and contains(@class,'lucide-cloud')]",
    // Branch marker next to the item header - '(D)' for draft, '(M)' for master (see VersionBranchMarker.tsx):
    versionItemBranchMarker: ".//span[contains(@class,'text-subtle') and contains(@class,'font-semibold')]",
};

class BaseVersionsWidget extends Page {
    get extensionView() {
        return this._parentElement + xpath.extensionViewDiv;
    }

    get versionItems() {
        return this.extensionView + xpath.versionsListItemComponent;
    }

    get publishedItems() {
        return this.extensionView + xpath.versionsListItemByName('Published');
    }

    get markedAsReadyItems() {
        return this.extensionView + xpath.versionsListItemByName('Marked as ready');
    }

    get unpublishedItems() {
        return this.extensionView + xpath.versionsListItemByName('Unpublished');
    }

    //Gets items with headers - Sorted
    get sortedItems() {
        return this.extensionView + xpath.versionsListItemByName('Sorted');
    }

    get editedItems() {
        return this.extensionView + xpath.versionsListItemByName('Edited');
    }

    get createdItems() {
        return this.extensionView + xpath.versionsListItemByName('Created');
    }

    // Items with the 'Permissions' header (the item was called 'Permissions updated' in the legacy widget):
    get permissionsUpdatedItems() {
        return this.extensionView + xpath.versionsListItemByName(appConst.VERSIONS_ITEM_HEADER.PERMISSIONS);
    }

    get movedItems() {
        return this.extensionView + xpath.versionsListItemByName('Moved');
    }

    get renamedItems() {
        return this.extensionView + xpath.versionsListItemByName('Renamed');
    }

    get restoreButton() {
        return this.extensionView + xpath.versionItemExpanded + BUTTONS.buttonByLabel('Restore');
    }

    // Label of the 'Show all activities' checkbox above the list of versions:
    get showAllActivitiesCheckbox() {
        return this.extensionView + xpath.showAllActivitiesSection + xpath.checkboxLabel;
    }

    // 'Show changes' button in the selection toolbar (gets visible when versions are selected for comparing):
    get showChangesButton() {
        return this.extensionView + xpath.selectionToolbar + BUTTONS.buttonByLabel('Show changes');
    }

    // 'Cancel' button in the selection toolbar - resets the selection of versions:
    get cancelSelectionButton() {
        return this.extensionView + xpath.selectionToolbar + BUTTONS.buttonByLabel('Cancel');
    }

    //Count version items that contain 'Revert' button
    async countVersionItems() {
        let items = await this.findElements(this.versionItems);
        return items.length;
    }

    // Waits until at least `expectedNumber` version items are rendered in the widget (the list is loaded asynchronously):
    async waitForNumberOfItems(expectedNumber, ms = appConst.mediumTimeout) {
        try {
            await this.getBrowser().waitUntil(
                async () => {
                    let items = await this.findElements(this.versionItems);
                    return items.length >= expectedNumber;
                },
                {
                    timeout: ms,
                    timeoutMsg: `Versions Widget - expected at least ${expectedNumber} version items to be displayed in: ${ms} ms`,
                },
            );
        } catch (err) {
            await this.handleError(
                `Versions Widget - waiting for ${expectedNumber} version items`,
                'err_versions_number',
                err,
            );
        }
    }

    async waitForPermissionsUpdatedItemDisplayed() {
        try {
            await this.waitForElementDisplayed(this.permissionsUpdatedItems);
        } catch (err) {
            await this.handleError(
                `'Permissions updated' items are not displayed in the widget`,
                'err_perm_updated',
                err,
            );
        }
    }

    async countPermissionsUpdatedItems() {
        try {
            await this.waitForPermissionsUpdatedItemDisplayed();
            let items = await this.findElements(this.permissionsUpdatedItems);
            return items.length;
        } catch (err) {
            await this.handleError(`Error when counting 'Permissions updated' items`, 'err_perm_updated', err);
        }
    }

    async getBranchMarkersInItemsByHeader(itemHeader) {
        try {
            let itemLocator = this.extensionView + xpath.versionsListItemByName(itemHeader);
            await this.waitForElementDisplayed(itemLocator, appConst.mediumTimeout);
            let versionItems = await this.findElements(itemLocator);
            let markers = [];
            for (const item of versionItems) {
                let elements = await item.$$(xpath.versionItemBranchMarker);
                markers.push(elements.length === 0 ? '' : (await elements[0].getText()).trim());
            }
            return markers;
        } catch (err) {
            await this.handleError(
                `Versions Widget - getting branch markers in the items: ${itemHeader}`,
                'err_version_branch_marker',
                err,
            );
        }
    }

    // Waits for a version item with the publish status ('Online', 'Expired' or 'Scheduled'), in any position in the list:
    async waitForStatusDisplayedInVersionItems(status) {
        try {
            let locator = this.versionItems + `//div[contains(@class,'truncate') and normalize-space(.)='${status}']`;
            await this.waitForElementDisplayed(locator, appConst.mediumTimeout);
        } catch (err) {
            await this.handleError(
                `Versions Widget - version item with the status '${status}' should be displayed`,
                'err_version_item_status',
                err,
            );
        }
    }

    async countSortedItems() {
        await this.waitForElementDisplayed(this.sortedItems);
        let items = await this.findElements(this.sortedItems);
        return items.length;
    }

    async waitForPublishedItemDisplayed() {
        try {
            await this.waitForElementDisplayed(this.publishedItems);
        } catch (err) {
            await this.handleError(`'Published' items are not displayed in the widget`, 'err_published_item', err);
        }
    }

    async countPublishedItems() {
        await this.waitForPublishedItemDisplayed();
        let items = await this.findElements(this.publishedItems);
        return items.length;
    }

    async waitForUnpublishedItemDisplayed() {
        try {
            await this.waitForElementDisplayed(this.unpublishedItems);
        } catch (err) {
            await this.handleError(`'Unpublished' items are not displayed in the widget`, 'err_unpublished_item', err);
        }
    }

    async countUnpublishedItems() {
        await this.waitForUnpublishedItemDisplayed();
        let items = await this.findElements(this.unpublishedItems);
        return items.length;
    }

    async countMarkedAsReadyItems() {
        await this.waitForElementDisplayed(this.markedAsReadyItems);
        let items = await this.findElements(this.markedAsReadyItems);
        return items.length;
    }

    async countMovedItems() {
        await this.waitForElementDisplayed(this.movedItems);
        let items = await this.findElements(this.movedItems);
        return items.length;
    }

    async countRenamedItems() {
        await this.waitForElementDisplayed(this.renamedItems);
        let items = await this.findElements(this.renamedItems);
        return items.length;
    }

    async countEditedItems() {
        await this.waitForElementDisplayed(this.editedItems);
        let items = await this.findElements(this.editedItems);
        return items.length;
    }

    async countCreatedItems() {
        await this.waitForElementDisplayed(this.createdItems);
        let items = await this.findElements(this.createdItems);
        return items.length;
    }

    // click on a version and expand the content-version-item
    async clickAndExpandVersion(index) {
        try {
            await this.waitForElementDisplayed(this.versionItems);
            //get clickable items:
            let items = await this.findElements(this.versionItems);
            //click on the item:
            await this.getBrowser().elementClick(items[index].elementId);
            return await this.pause(300);
        } catch (err) {
            await this.handleError(
                `Version Widget - error during expanding version item at index: ${index}`,
                'err_expand_version',
                err,
            );
        }
    }

    //get all version items with the header then click on required item:
    async clickOnVersionItemByHeader(versionHeader, index) {
        try {
            let i = index === undefined ? 0 : index;
            await this.waitForElementDisplayed(this.versionItems);
            //get all version items with the header:
            let locator = xpath.versionsListItemByName(versionHeader);
            await this.waitForElementDisplayed(locator);
            let items = await this.findElements(locator);
            //click on the item:
            await items[i].click();
            return await this.pause(300);
        } catch (err) {
            await this.handleError(
                `Version Widget - error during clicking on the version : ${versionHeader}`,
                'err_expand_version',
                err,
            );
        }
    }

    // Gets publish messages from 'Published' items. A message is displayed only in the expanded item,
    // and 'Published' items are listed only when 'Show all activities' is checked.
    // The widget collapses the expanded item when the content is updated (e.g. by the events after publishing),
    // so the top 'Published' item is expanded again until its message stays displayed.
    async getPublishMessagesFromPublishedItems() {
        try {
            await this.waitForElementDisplayed(this.publishedItems, appConst.mediumTimeout);
            let locator = this.publishedItems + xpath.publishMessageDiv;
            await this.getBrowser().waitUntil(
                async () => {
                    if (!(await this.isElementDisplayed(locator))) {
                        let items = await this.findElements(this.publishedItems);
                        await items[0].click();
                    }
                    await this.pause(700);
                    return await this.isElementDisplayed(locator);
                },
                { timeout: appConst.longTimeout, interval: 300 },
            );
            return await this.getTextInDisplayedElements(locator);
        } catch (err) {
            await this.handleError(
                `Versions Widget - publish message in 'Published' item`,
                'err_version_publish_message',
                err,
            );
        }
    }

    async clickAndExpandVersionItemByHeader(versionHeader, index) {
        try {
            let i = index === undefined ? 0 : index;
            await this.waitForElementDisplayed(this.versionItems);
            // get clickable items:
            let locator = this.versionItemByDisplayName(versionHeader);
            let items = await this.findElements(locator);
            // click on the item:
            await items[i].click();
            return await this.pause(300);
        } catch (err) {
            await this.handleError(
                `Version Widget - Version iten has been clicked : ${versionHeader}`,
                'err_expand_version',
                err,
            );
        }
    }

    // waits for Version Widget is loaded, Exception will be thrown after the timeout exceeded
    async waitForLoaded() {
        try {
            await this.waitForElementDisplayed(this.extensionView);
        } catch (err) {
            await this.handleError('Version Widget was not loaded', 'err_load_versions_widget', err);
        }
    }

    // waits for Version Widget is loaded, returns false after the timeout exceeded
    async isWidgetLoaded() {
        try {
            return await this.waitForElementDisplayed(this.extensionView);
        } catch (err) {
            return false;
        }
    }

    async waitForRestoreButtonNotDisplayed() {
        try {
            return await this.waitForElementNotDisplayed(this.restoreButton);
        } catch (err) {
            await this.handleError('Restore button should not be displayed', 'err_restore_button', err);
        }
    }

    async waitForRestoreButtonDisplayed() {
        try {
            return await this.waitForElementDisplayed(this.restoreButton);
        } catch (err) {
            await this.handleError('Restore button should be displayed', 'err_restore_button', err);
        }
    }

    async clickOnRestoreButton() {
        try {
            let aa = await this.findElements(this.restoreButton);
            await this.waitForElementDisplayed(this.restoreButton);
            await this.clickOnElement(this.restoreButton);
            return await this.pause(2000);
        } catch (err) {
            await this.handleError(`Version Widget - clicked on 'Restore' button`, 'err_restore_button', err);
        }
    }

    async waitForRestoreButtonDisabled() {
        try {
            let res = await this.getDisplayedElements(this.restoreButton);
            await res[0].waitForEnabled({ timeout: 2000, reverse: true });
            return await this.pause(appConst.mediumTimeout);
        } catch (err) {
            await this.handleError('Version Widget - Restore button should be disabled', 'err_restore_button', err);
        }
    }

    async waitForMovedItemDisplayed() {
        try {
            return await this.waitForElementDisplayed(this.movedItems);
        } catch (err) {
            await this.handleError('Versions Widget, Moved item should be displayed', 'err_moved_item', err);
        }
    }

    async waitForRenamedItemDisplayed() {
        try {
            return await this.waitForElementDisplayed(this.renamedItems);
        } catch (err) {
            await this.handleError('Versions Widget, Renamed item should be displayed', 'err_renamed_item', err);
        }
    }

    async waitForVersionCheckboxDisplayed(itemHeader, index) {
        try {
            let i = index === undefined ? 0 : index;
            let itemLocator = this.extensionView + xpath.versionsListItemByName(itemHeader);
            await this.waitForElementDisplayed(itemLocator, appConst.mediumTimeout);
            let versionItems = await this.findElements(itemLocator);
            let checkboxElements = await versionItems[i].$$(xpath.versionCheckboxDiv);
            if (checkboxElements.length === 0) {
                throw new Error(`No version checkbox found for itemHeader: ${itemHeader} at index: ${i}`);
            }
            await checkboxElements[0].waitForDisplayed({ timeout: appConst.shortTimeout });
        } catch (err) {
            await this.handleError(
                `Versions Widget - version checkbox should be displayed: ${itemHeader}`,
                'err_version_checkbox',
                err,
            );
        }
    }

    async clickOnVersionCheckbox(itemHeader, index) {
        try {
            let i = index === undefined ? 0 : index;
            let itemLocator = this.extensionView + xpath.versionsListItemByName(itemHeader);
            await this.waitForElementDisplayed(itemLocator);
            let versionItems = await this.findElements(itemLocator);
            // the checkbox input is hidden, so click on its label element:
            let labelElements = await versionItems[i].$$(xpath.versionCheckboxDiv + '//label');
            if (labelElements.length === 0) {
                throw new Error(`No version checkbox found for itemHeader: ${itemHeader} at index: ${i}`);
            }
            await labelElements[0].click();
            return await this.pause(200);
        } catch (err) {
            await this.handleError(
                'Versions Widget, tried to click on the version checkbox...',
                'err_click_version_checkbox',
                err,
            );
        }
    }

    async isVersionCheckboxSelected(itemHeader, index) {
        try {
            let i = index === undefined ? 0 : index;
            let itemLocator = this.extensionView + xpath.versionsListItemByName(itemHeader);
            let versionItems = await this.findElements(itemLocator);
            let checkboxElements = await versionItems[i].$$(xpath.versionCheckboxDiv + "//input[@type='checkbox']");
            if (checkboxElements.length === 0) {
                throw new Error(`No version checkbox found for itemHeader: ${itemHeader} at index: ${i}`);
            }
            return await checkboxElements[0].isSelected();
        } catch (err) {
            await this.handleError(
                'Versions Widget, tried to check if the version checkbox is selected...',
                'err_version_checkbox_selected',
                err,
            );
        }
    }

    // Returns the user-name line ('By Super User') for the version item with the header ('Sorted', 'Edited'...):
    async getUserNameInItemByHeader(itemHeader, index) {
        try {
            let i = index === undefined ? 0 : index;
            let itemLocator = this.extensionView + xpath.versionsListItemByName(itemHeader);
            await this.waitForElementDisplayed(itemLocator, appConst.mediumTimeout);
            let versionItems = await this.findElements(itemLocator);
            if (versionItems.length === 0 || versionItems[i] === undefined) {
                throw new Error(`No version item found for the header: ${itemHeader} at index: ${i}`);
            }
            let elements = await versionItems[i].$$(".//div[contains(@class,'text-xs')]");
            if (elements.length === 0) {
                throw new Error(`No user name found in the version item with the header: ${itemHeader} at index: ${i}`);
            }
            return await elements[0].getText();
        } catch (err) {
            await this.handleError('Versions Widget, tried to get user name...', 'err_version_username', err);
        }
    }

    // Headers or displayNames :Created, Edited.  Permissions Updated is excluded
    versionItemByDisplayName(displayName) {
        return this.extensionView + xpath.versionsListItemByName(displayName);
    }

    // Toggles the 'Show all activities' checkbox: switches the widget between the 'full' display mode
    // (every activity) and the 'standard' one (data changes only):
    async clickOnShowAllActivitiesCheckbox() {
        try {
            await this.waitForElementDisplayed(this.showAllActivitiesCheckbox, appConst.mediumTimeout);
            await this.clickOnElement(this.showAllActivitiesCheckbox);
            return await this.pause(500);
        } catch (err) {
            await this.handleError(
                `Versions Widget - clicked on 'Show all activities' checkbox`,
                'err_click_on_show_all_activities',
                err,
            );
        }
    }

    async isShowAllActivitiesCheckboxSelected() {
        try {
            let locator =
                this.extensionView + xpath.showAllActivitiesSection + xpath.checkboxLabel + "//input[@type='checkbox']";
            await this.waitForExist(locator, appConst.mediumTimeout);
            let checkbox = await this.findElement(locator);
            return await checkbox.isSelected();
        } catch (err) {
            await this.handleError(
                `Versions Widget - 'Show all activities' checkbox state`,
                'err_show_all_activities_checkbox',
                err,
            );
        }
    }

    // Returns the publish status in the version item ('Online', 'Expired' or 'Scheduled'), the top item by default.
    // Only the online version has a text status, other published versions get the 'cloud' icon instead,
    // so an empty string is returned for them - use isStatusIconDisplayedInVersionItem() in that case.
    async getContentStatusInTopItem(index) {
        try {
            let i = index === undefined ? 0 : index;
            let versionItem = await this.getVersionItem(i);
            let statusElements = await versionItem.$$(xpath.versionItemStatusDiv);
            if (statusElements.length === 0) {
                return '';
            }
            return await statusElements[0].getText();
        } catch (err) {
            await this.handleError(
                'Versions Widget - getting the status in the version item',
                'err_version_status',
                err,
            );
        }
    }

    // The 'cloud' icon replaces the text status in a version that is published but is not online any more,
    // e.g. after 'Unpublish' or after a newer version has been published:
    async isStatusIconDisplayedInVersionItem(index) {
        try {
            let i = index === undefined ? 0 : index;
            let versionItem = await this.getVersionItem(i);
            let icons = await versionItem.$$(xpath.versionItemStatusIcon);
            return icons.length > 0 && (await icons[0].isDisplayed());
        } catch (err) {
            await this.handleError(
                'Versions Widget - getting the status icon in the version item',
                'err_version_status_icon',
                err,
            );
        }
    }

    async getVersionItem(index) {
        await this.waitForElementDisplayed(this.versionItems, appConst.mediumTimeout);
        let items = await this.findElements(this.versionItems);
        if (items[index] === undefined) {
            throw new Error(`No version item found at index: ${index}, total items: ${items.length}`);
        }
        return items[index];
    }

    async clickOnShowChangesButton() {
        try {
            await this.waitForElementDisplayed(this.showChangesButton);
            return await this.clickOnElement(this.showChangesButton);
        } catch (err) {
            await this.handleError("Versions Widget - 'Show changes' button", 'err_show_changes_button', err);
        }
    }

    async clickOnCancelSelectionButton() {
        try {
            await this.waitForElementDisplayed(this.cancelSelectionButton);
            return await this.clickOnElement(this.cancelSelectionButton);
        } catch (err) {
            await this.handleError(
                "Versions Widget - 'Cancel' selection button",
                'err_cancel_selection_versions_button',
                err,
            );
        }
    }
}

module.exports = BaseVersionsWidget;
