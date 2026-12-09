/**
 * Created on 28.03.2018.
 */
const Page = require('../page');
const appConst = require('../../libs/app_const');
const { COMMON } = require('../../libs/elements');

const xpath = {
    parentListElement: "//ancestor::div[contains(@class,'item-view-wrapper')]",
    pageComponentsItemName: "//div[@role='treeitem']//span[text()]",
    fragmentsName: "//div[@role='treeitem'][.//*[contains(@class,'lucide-puzzle')]]//span[contains(@class,'truncate')]",
    pageComponentsItemViewer: "//div[contains(@id,'PageComponentsItemViewer')]",
    contextMenuItems: "//div[@data-component='ContextMenu.Content']//div[@data-component='ContextMenu.Item']",
    pageComponentsItemViewerByType(componentType) {
        return `//div[contains(@id,'PageComponentsItemViewer') and contains(@class,'${componentType}')]`;
    },
    pageComponentsTreeGrid: `//div[contains(@id,'PageComponentsTreeGrid')]`,
    contextMenuTrigger(name) {
        return `//div[@role='treeitem']//span[@class and contains(@class, 'truncate') and text()='${name}']`;
    },
    contextMenuItemByName(name) {
        return `//div[@data-component='ContextMenu.Content']//div[@data-component='ContextMenu.Item' and text()='${name}']`;
    },
    // Matches Item or SubTrigger in the top-level menu (text only, no SVG children at this level)
    contextMenuTopLevelItemByName(name) {
        return `//div[@data-component='ContextMenu.Content']//*[(@data-component='ContextMenu.Item' or @data-component='ContextMenu.SubTrigger') and normalize-space(text())='${name}']`;
    },
    // Matches Item inside a SubContent panel (icon + text node)
    contextSubMenuItemByName(name) {
        return `//div[@data-component='ContextMenu.SubContent']//div[@data-component='ContextMenu.Item' and normalize-space(.)='${name}']`;
    },
    treeItemByName(name) {
        return `//div[@role='treeitem' and .//span[contains(@class,'truncate') and text()='${name}']]`;
    },
    // Relative to a tree item: descriptor icon is <img> or a masked <span> for colorable svg.
    customIcon: `.//img[@src] | .//span[@aria-hidden='true' and contains(@style,'mask-image')]`,
    partDefaultIcon: `.//*[name()='svg' and contains(@class,'lucide-box')]`,
    // Match the chevron button; sortable rows also contain a decorative Move button.
    rowExpanderButton(name) {
        return `//div[@role='treeitem' and .//span[contains(@class,'truncate') and text()='${name}']]//button[.//*[name()='svg' and contains(@class,'lucide-chevron-right')]]`;
    },
};

class BasePageComponentView extends Page {
    async rightClickAndOpenContextMenu(name) {
        try {
            let contextMenuTrigger = this.container + xpath.contextMenuTrigger(name);
            await this.waitForElementDisplayed(contextMenuTrigger);
            await this.pause(300);
            // Perform right click
            let element = await this.findElement(contextMenuTrigger);
            await element.click({ button: 2 });
            // Wait for context menu to appear
            let locator = COMMON.PCV.contextMenuDiv;
            await this.waitForElementDisplayed(locator);
            return await this.pause(500);
        } catch (err) {
            await this.handleError(
                `Error when right-clicking on context menu trigger: ${name} in PCV`,
                'err_right_click_menu',
                err,
            );
        }
    }

    async clickOnMenuItem(menuItem) {
        try {
            let selector = xpath.contextMenuItemByName(menuItem);
            await this.waitForElementDisplayed(selector);
            await this.clickOnElement(selector);
            return await this.pause(200);
        } catch (err) {
            await this.handleError(
                `Error when clicking on the menu item: ${menuItem} in PCV`,
                'err_click_menu_item',
                err,
            );
        }
    }

    async isComponentSelected(displayName) {
        try {
            let locator =
                this.container +
                `//div[@role='treeitem']//span[contains(@class,'truncate') and text()='${displayName}']` +
                `/ancestor::div[@role='treeitem']`;
            await this.waitForElementDisplayed(locator, appConst.shortTimeout);
            let attr = await this.getAttribute(locator, 'class');
            return attr.includes('bg-surface-selected');
        } catch (err) {
            let screenshot = await this.saveScreenshotUniqueName('err_pcv_component');
            throw new Error(`Error occurred in 'isComponentSelected' in PCV, screenshot:${screenshot} ` + err);
        }
    }

    async waitForItemSelected(displayName) {
        let locator =
            this.container +
            `//div[@role='treeitem']//span[contains(@class,'truncate') and text()='${displayName}']` +
            `/ancestor::div[@role='treeitem']`;
        await this.getBrowser().waitUntil(
            async () => {
                let result = await this.getAttribute(locator, 'class');
                return result.includes('bg-surface-selected');
            },
            { timeout: appConst.mediumTimeout, timeoutMsg: `PCV item '${displayName}' should be selected` },
        );
    }

    async waitForItemNotSelected(displayName) {
        let locator =
            this.container +
            `//div[@role='treeitem']//span[contains(@class,'truncate') and text()='${displayName}']` +
            `/ancestor::div[@role='treeitem']`;
        await this.getBrowser().waitUntil(
            async () => {
                let result = await this.getAttribute(locator, 'class');
                return !result.includes('bg-surface-selected');
            },
            { timeout: appConst.mediumTimeout, timeoutMsg: `PCV item '${displayName}' should not be selected` },
        );
    }

    // Keyboard focus is the real DOM focus on the tree item, arrow keys move it without changing the selection.
    async waitForItemFocused(displayName) {
        try {
            let locator = this.container + xpath.treeItemByName(displayName);
            await this.getBrowser().waitUntil(
                async () => {
                    let items = await this.findElements(locator);
                    return items.length > 0 && (await items[0].isFocused());
                },
                { timeout: appConst.mediumTimeout, timeoutMsg: `PCV item '${displayName}' should be focused` },
            );
        } catch (err) {
            await this.handleError(`PCV - the item '${displayName}' is not focused`, 'err_pcv_item_focused', err);
        }
    }

    async waitForComponentItemDisplayed(displayName) {
        let selector =
            this.container + `//div[@role='treeitem']//span[contains(@class,'truncate') and text()='${displayName}']`;
        return await this.waitForElementDisplayed(selector);
    }

    async clickOnComponentByDisplayName(displayName) {
        try {
            let selector =
                this.container +
                `//div[@role='treeitem']//span[contains(@class,'truncate') and text()='${displayName}']`;
            await this.waitForElementDisplayed(selector);
            await this.clickOnElement(selector);
            return await this.pause(400);
        } catch (err) {
            let screenshot = await this.saveScreenshotUniqueName('err_component_click');
            throw new Error(
                `Page Component View - Error occurred after clicking on the component, screenshot${screenshot}: ` + err,
            );
        }
    }

    async clickOnComponent(componentName) {
        try {
            let item = this.container + xpath.contextMenuTrigger(componentName);
            await this.waitForElementDisplayed(item);
            await this.clickOnElement(item);
            return await this.pause(500);
        } catch (err) {
            let screenshot = await this.saveScreenshotUniqueName('err_component_click');
            throw new Error('Error when clicking on the `Component`, screenshot: ' + screenshot + ' ' + err);
        }
    }

    // Click on the toggle icon and expand/collapse the row in PageComponent View
    async clickOnRowExpander(componentName) {
        try {
            let toggleButton = this.container + xpath.rowExpanderButton(componentName);
            await this.waitForElementDisplayed(toggleButton);
            await this.clickOnElement(toggleButton);
            return await this.pause(500);
        } catch (err) {
            let screenshot = await this.saveScreenshotUniqueName('err_component_view');
            throw new Error(`PCV, Error clicking row expander for '${componentName}', screenshot:${screenshot} ` + err);
        }
    }

    async getContextMenuItems() {
        let locator = xpath.contextMenuItems;
        await this.waitForElementDisplayed(locator);
        return await this.getTextInDisplayedElements(locator);
    }

    // Waits until the context menu of the components tree gets closed.
    // The menu is rendered in the parent document, switch to the parent frame before calling this method.
    async waitForContextMenuNotDisplayed() {
        try {
            return await this.waitForElementNotDisplayed(COMMON.PCV.contextMenuDiv, appConst.mediumTimeout);
        } catch (err) {
            await this.handleError(
                'Page Component View - the context menu should be closed',
                'err_pcv_context_menu_not_closed',
                err,
            );
        }
    }

    waitForMenuItemNotDisplayed(menuItem) {
        let selector = xpath.contextMenuItemByName(menuItem);
        return this.waitForElementNotDisplayed(selector, appConst.shortTimeout);
    }

    async selectMenuItem(items) {
        try {
            for (const menuItem of items) {
                await this.clickOnMenuItem(menuItem);
            }
            return await this.pause(300);
        } catch (err) {
            await this.handleError(`Error selecting menu items: ${items.join(' → ')}`, 'err_select_menu_items', err);
        }
    }

    // Supports two-level context menus: items[0] is clicked in the top-level menu (Item or SubTrigger),
    // items[1..n] are clicked in the SubContent panel that opens after hovering the SubTrigger.
    async selectContextMenuItem(items) {
        try {
            const [firstItem, ...subItems] = items;
            let firstSelector = xpath.contextMenuTopLevelItemByName(firstItem);
            await this.waitForElementDisplayed(firstSelector);
            await this.clickOnElement(firstSelector);
            await this.pause(500);
            for (const item of subItems) {
                let selector = xpath.contextSubMenuItemByName(item);
                await this.waitForElementDisplayed(selector);
                await this.clickOnElement(selector);
                await this.pause(500);
            }
        } catch (err) {
            await this.handleError(
                `Error selecting context menu items: ${items.join(' → ')}`,
                'err_select_context_menu',
                err,
            );
        }
    }

    // Wait for Context-menu-item is displayed:
    async waitForMenuItemPresent(name) {
        try {
            let selector = xpath.contextMenuTopLevelItemByName(name);
            return this.waitForElementDisplayed(selector);
        } catch (err) {
            await this.handleError(
                `Page Component View - the context menu item is not displayed: ${name}`,
                'err_pcv_item',
                err,
            );
        }
    }

    // A disabled context menu item is marked with aria-disabled='true', its class does not contain 'disabled'.
    // Items with a submenu ('Insert') are rendered as 'ContextMenu.SubTrigger', so both kinds are matched.
    async isContextMenuItemDisabled(menuItem) {
        let locator = xpath.contextMenuTopLevelItemByName(menuItem);
        await this.waitForElementDisplayed(locator);
        let ariaDisabled = await this.getAttribute(locator, 'aria-disabled');
        return ariaDisabled === 'true';
    }

    async waitForContextMenuItemDisabled(menuItem) {
        try {
            await this.getBrowser().waitUntil(
                async () => {
                    return await this.isContextMenuItemDisabled(menuItem);
                },
                { timeout: appConst.mediumTimeout, timeoutMsg: 'The context menu item is not disabled!' },
            );
        } catch (err) {
            await this.handleError(
                `Page Component View - the context menu item is not disabled`,
                'err_pcv_context_menu',
                err,
            );
        }
    }

    async waitForContextMenuItemEnabled(menuItem) {
        try {
            await this.getBrowser().waitUntil(
                async () => {
                    return !(await this.isContextMenuItemDisabled(menuItem));
                },
                { timeout: appConst.mediumTimeout, timeoutMsg: 'The context menu item is not enabled' },
            );
        } catch (err) {
            await this.handleError(
                `Page Component View - the context menu item is not enabled`,
                'err_pcv_context_menu',
                err,
            );
        }
    }

    // Swaps two components in PCV using the keyboard-based dnd: Space picks the item up, arrow keys move it, Space drops it.
    // Only draggable rows are collected (regions and the root carry no aria-roledescription):
    async swapComponents(sourceName, destinationName) {
        try {
            const allItemsLocator =
                this.container +
                "//div[@data-component='SortableList']/div[@role='treeitem' and @aria-roledescription='sortable tree item']";
            const allItems = await this.findElements(allItemsLocator);
            let sourceIndex = -1;
            let destIndex = -1;
            for (let i = 0; i < allItems.length; i++) {
                const text = await allItems[i].getText();
                if (text.includes(sourceName)) {
                    sourceIndex = i;
                }
                if (text.includes(destinationName)) {
                    destIndex = i;
                }
            }
            if (sourceIndex === -1 || destIndex === -1) {
                throw new Error(`Component not found: source='${sourceName}', destination='${destinationName}'`);
            }
            const sourceElem = allItems[sourceIndex];
            // focus the row without clicking - a click selects the component and the focus gets lost after re-rendering:
            await this.getBrowser().execute((el) => el.focus(), sourceElem);
            await this.pause(200);
            await this.keys('Space');
            await this.getBrowser().waitUntil(
                async () => {
                    let dragging = await sourceElem.getAttribute('data-dragging');
                    return dragging === 'true';
                },
                { timeout: appConst.shortTimeout, timeoutMsg: `DnD - the component '${sourceName}' was not picked up` },
            );
            const steps = destIndex - sourceIndex;
            const arrowKey = steps > 0 ? 'ArrowDown' : 'ArrowUp';
            for (let i = 0; i < Math.abs(steps); i++) {
                await this.keys(arrowKey);
                await this.pause(300);
            }
            await this.keys('Space');
            return await this.pause(500);
        } catch (err) {
            await this.handleError(
                `Error during components swap: '${sourceName}' and '${destinationName}' in PCV`,
                'err_swap_components',
                err,
            );
        }
    }

    // Returns the tree item with the display name, index is used when several items have the same name.
    async findTreeItem(displayName, index = 0) {
        let items = await this.findElements(this.container + xpath.treeItemByName(displayName));
        if (items.length <= index) {
            throw new Error(`PCV item '${displayName}' with index ${index} was not found, found: ${items.length}`);
        }
        return items[index];
    }

    // Default icon is the lucide 'Box' svg, it is rendered when the descriptor has no icon or the icon failed to load.
    async isItemWithDefaultIcon(partDisplayName, index = 0) {
        let item = await this.findTreeItem(partDisplayName, index);
        let defaultIcons = await item.$$(xpath.partDefaultIcon);
        return defaultIcons.length > 0 && (await defaultIcons[0].isDisplayed());
    }

    // Custom icon is rendered as <img> or as a masked <span> (colorable svg) instead of the lucide svg.
    async isItemWithCustomIcon(partDisplayName, index = 0) {
        let item = await this.findTreeItem(partDisplayName, index);
        let customIcons = await item.$$(xpath.customIcon);
        return customIcons.length > 0 && (await customIcons[0].isDisplayed());
    }

    async waitForItemWithCustomIcon(partDisplayName, index = 0) {
        try {
            await this.getBrowser().waitUntil(
                async () => {
                    try {
                        return (
                            (await this.isItemWithCustomIcon(partDisplayName, index)) &&
                            !(await this.isItemWithDefaultIcon(partDisplayName, index))
                        );
                    } catch (err) {
                        // The tree is re-rendered after saving, the item may be missing or stale for a moment.
                        return false;
                    }
                },
                {
                    timeout: appConst.mediumTimeout,
                    timeoutMsg: `Custom icon should be displayed in PCV item '${partDisplayName}', index: ${index}`,
                },
            );
        } catch (err) {
            await this.handleError(
                `PCV - custom icon is not displayed in the item '${partDisplayName}'`,
                'err_pcv_custom_icon',
                err,
            );
        }
    }

    async waitForItemWithDefaultIcon(partDisplayName, index = 0) {
        try {
            await this.getBrowser().waitUntil(
                async () => {
                    try {
                        return await this.isItemWithDefaultIcon(partDisplayName, index);
                    } catch (err) {
                        return false;
                    }
                },
                {
                    timeout: appConst.mediumTimeout,
                    timeoutMsg: `Default icon should be displayed in PCV item '${partDisplayName}', index: ${index}`,
                },
            );
        } catch (err) {
            await this.handleError(
                `PCV - default icon is not displayed in the item '${partDisplayName}'`,
                'err_pcv_default_icon',
                err,
            );
        }
    }

    async getFragmentsDisplayName() {
        let locator = this.container + xpath.fragmentsName;
        return await this.getTextInDisplayedElements(locator);
    }

    async getPageComponentsDisplayName() {
        let locator = this.container + xpath.pageComponentsItemName;
        return await this.getTextInDisplayedElements(locator);
    }

    async getTextComponentsDisplayName() {
        let locator =
            this.container +
            `//div[@role='treeitem'][.//*[contains(@class,'lucide-pen-line')]]` +
            `//span[contains(@class,'truncate')]`;
        return await this.getTextInDisplayedElements(locator);
    }

    async waitForItemDisplayed(itemDisplayName) {
        try {
            let locator =
                this.container +
                `//div[@role='treeitem']//span[contains(@class,'truncate') and text()='${itemDisplayName}']`;
            return await this.waitForElementDisplayed(locator);
        } catch (err) {
            await this.handleError(
                `Page Component View - item '${itemDisplayName}' should be displayed`,
                'err_pcv_item_displayed',
                err,
            );
        }
    }

    // Returns true when the red (alert) icon is displayed in the component's row.
    // The icon gets rendered asynchronously, after the descriptor and its config are loaded, so the method waits for it.
    async isComponentInvalid(name, ms = appConst.shortTimeout) {
        try {
            let treeItem = this.container + xpath.treeItemByName(name);
            let alertIcon = treeItem + `//*[name()='svg' and contains(@class,'lucide-octagon-alert')]`;
            // The row must be present, otherwise 'false' would mean 'the component was not found' (wrong frame, collapsed parent, wrong name)
            await this.waitForElementDisplayed(treeItem, appConst.mediumTimeout);
            try {
                await this.getBrowser().waitUntil(async () => await this.isElementDisplayed(alertIcon), {
                    timeout: ms,
                    interval: 200,
                });
                return true;
            } catch (err) {
                return false;
            }
        } catch (err) {
            let screenshot = await this.saveScreenshotUniqueName('err_pcv_component_invalid');
            throw new Error(
                `Error checking invalid state for component '${name}' in PCV, screenshot:${screenshot} ` + err,
            );
        }
    }

    async expandItem(item) {
        let locator = this.container + xpath.rowExpanderButton(item);
        await this.waitForElementDisplayed(locator);
        await this.clickOnElement(locator);
        return await this.pause(200);
    }
}

module.exports = BasePageComponentView;
