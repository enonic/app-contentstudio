/**
 * Created on 20/06/2018.  updated on 11.05.2026
 */
const Page = require('../page');
const { BUTTONS } = require('../../libs/elements');
const appConst = require('../../libs/app_const');

const xpath = {
    container: "//div[contains(@id,'ContentItemPreviewPanel')]",
    toolbar: `//div[contains(@id,'PreviewToolbar')  and @aria-label='Preview toolbar']`,
    divPreviewWidgetDropdown: "//div[contains(@id,'PreviewWidgetDropdown')]",
    status: `//div[contains(@class,'content-status-wrapper')]/span[contains(@class,'status')]`,
    issueMenuButton: `//div[contains(@id,'MenuButton')]`,
    showChangesButtonToolbar: "//button[contains(@class,'show-changes') and @title='Show changes']",
    previewNotAvailableSpan: "//div[@class='no-preview-message']//span[text()='Preview not available']",
    noPreviewMessageSpan:
        "//div[@data-component='PreviewLabel'][.//*[name()='svg' and contains(@class,'lucide-eye-off')]]//span",
    iframe: "//iframe[contains(@src,'contentstudio/site/')]",
    previewToolbarMenuItem: (optionName) => {
        return `//div[contains(@id,'PreviewToolbar') and @role='menu']//div[@role='menuitemradio' and descendant::span[text()='${optionName}']]`;
    },
    emulatorMenuItem: `//div[contains(@id,'PreviewToolbar')]//div[@role='group']//div[@role='menuitemradio']//p/span[1]`,
};

// Browse Panel -> Content Item Preview Panel
class ContentItemPreviewPanel extends Page {
    get liveViewFrame() {
        return xpath.container + '//iframe';
    }

    get emulatorDropdown() {
        return xpath.toolbar + BUTTONS.buttonAriaLabel('Open emulator selector');
    }

    get previewWidgetDropdown() {
        return xpath.toolbar + BUTTONS.buttonAriaLabel('Open widget selector');
    }

    get versionHistoryButton() {
        return xpath.toolbar + BUTTONS.buttonAriaLabel('Open version history');
    }

    get previewNotAvailableMessage() {
        return xpath.container + xpath.previewNotAvailableSpan;
    }

    async waitForPreviewToolbarNotDisplayed() {
        let element = await this.findElement(xpath.container + xpath.toolbar);
        await element.waitForDisplayed({ reverse: true, timeout: appConst.mediumTimeout });
    }

    async waitForVersionHistoryButtonDisplayed() {
        return await this.waitForElementDisplayed(this.versionHistoryButton);
    }

    async waitForVersionHistoryButtonNotDisplayed() {
        let element = await this.findElement(this.versionHistoryButton);
        await element.waitForDisplayed({ reverse: true, timeout: appConst.mediumTimeout });
    }

    async clickOnOpenVersionHistoryButton() {
        try {
            await this.waitForVersionHistoryButtonDisplayed();
            return await this.clickOnElement(this.versionHistoryButton);
        } catch (err) {
            await this.handleError(
                `Tried to click on 'Version History' button in the Preview Toolbar: `,
                'err_version_history_btn',
                err,
            );
        }
    }

    async waitForPreviewNotAvailAbleMessageDisplayed() {
        try {
            return await this.waitForElementDisplayed(this.previewNotAvailableMessage, appConst.mediumTimeout);
        } catch (err) {
            await this.handleError(`Preview not available - message should be displayed`, 'err_preview_msg', err);
        }
    }

    async waitForPreviewIframeClass(value) {
        let locator = xpath.container + '//iframe';
        await this.getBrowser().waitUntil(
            async () => {
                let text = await this.getAttribute(locator, 'class');
                return text === value;
            },
            { timeout: appConst.shortTimeout, timeoutMsg: "Iframe should be with class 'application' attribute" },
        );
    }

    // Waits for the image to be displayed in the iframe(Live View)
    async waitForImageElementDisplayed() {
        try {
            let locator = '//img';
            await this.switchToFrame(xpath.container + "//iframe[@class='image']");
            return await this.waitForElementDisplayed(locator, appConst.mediumTimeout);
        } catch (err) {
            await this.handleError(`Image element should be displayed in the iframe.`, 'err_image_element', err);
        }
    }

    async switchToLiveViewFrame() {
        return await this.switchToFrame(this.liveViewFrame);
    }

    async waitFor404ErrorDisplayed() {
        try {
            let locator = "//h3[text()='404 - Not Found']";
            return await this.waitForElementDisplayed(locator, appConst.mediumTimeout);
        } catch (err) {
            await this.handleError(`404 error should be displayed in the iframe: err_404`, 'err_404', err);
        }
    }

    async getJSON_info(keyText) {
        let locator = `//span[@class='key' and contains(.,'${keyText}')]/following-sibling::span[@class='string'][1]`;
        await this.waitForElementDisplayed(locator, appConst.mediumTimeout);
        return await this.getText(locator);
    }

    waitForPanelVisible() {
        return this.waitForElementDisplayed(xpath.container, appConst.shortTimeout).catch((err) => {
            throw new Error('Content Item preview toolbar was not loaded ' + err);
        });
    }

    async getLabelInOpenVersionsHistoryButton() {
        let result = await this.getDisplayedElements(this.versionHistoryButton + '//span');
        if (result.length === 0) {
            throw new Error('Content status is not displayed: ');
        }
        return await result[0].getText();
    }

    // Verifies that the element(selector) is displayed in the iframe in Preview Panel
    async waitForElementDisplayedInFrame(selector) {
        try {
            await this.switchToFrame(xpath.container + xpath.iframe);
            let result = await this.waitForElementDisplayed(selector);
            await this.switchToParentFrame();
            return result;
        } catch (err) {
            await this.switchToParentFrame();
            await this.handleError(
                `Element should be displayed in the iframe: ${selector}`,
                'err_element_in_frame',
                err,
            );
        }
    }

    async switchToTextFrame() {
        try {
            let locator = xpath.container + "//iframe[contains(@class,'text')]";
            await this.waitForElementDisplayed(locator, appConst.mediumTimeout);
            await this.switchToFrame(locator);
        } catch (err) {
            await this.handleError(`Tried to switch to iframe`, 'err_text_iframe', err);
        }
    }

    // Checks that the element(selector) is not displayed in the iframe in Preview Panel
    async waitForElementNotDisplayedInFrame(selector) {
        try {
            await this.switchToFrame(xpath.container + xpath.iframe);
            let result = await this.waitForElementNotDisplayed(selector, appConst.mediumTimeout);
            await this.switchToParentFrame();
            return result;
        } catch (err) {
            await this.switchToParentFrame();
            return false;
        }
    }

    async clickOnElementInFrame(selector) {
        try {
            await this.switchToFrame(xpath.container + xpath.iframe);
            await this.clickOnElement(selector);
            return await this.switchToParentFrame();
        } catch (err) {
            await this.switchToParentFrame();
            await this.handleError(`Tried to click on the element in iframe:`, 'err_click_element_in_frame', err);
        }
    }

    //  gets a text(*.txt) in the Preview panel
    async getTextInAttachmentPreview() {
        try {
            let textLocator = '//body/pre';
            await this.waitForElementDisplayed(textLocator);
            return await this.getText(textLocator);
        } catch (err) {
            await this.handleError(`Tried to get the text in attachment preview: `, 'err_attachment_preview', err);
        }
    }

    async getNoPreviewMessage() {
        try {
            let locator = xpath.container + xpath.noPreviewMessageSpan;
            await this.waitForElementDisplayed(locator);
            return await this.getTextInDisplayedElements(locator);
        } catch (err) {
            await this.handleError(
                `Tried to get the 'No preview available' message in Preview Panel: `,
                'err_no_preview_msg',
                err,
            );
        }
    }

    async get500ErrorText() {
        let locator = '//h1';
        await this.waitForElementDisplayed(locator, appConst.mediumTimeout);
        return await this.getTextInDisplayedElements(locator);
    }

    async waitForToolbarRoleAttribute(expectedRole) {
        let locator = xpath.toolbar;
        await this.getBrowser().waitUntil(
            async () => {
                let text = await this.getAttribute(locator, 'role');
                return text === expectedRole;
            },
            {
                timeout: appConst.shortTimeout,
                timeoutMsg: "Content Item preview toolbar should be with 'role=toolbar' attribute",
            },
        );
    }

    // check for Accessibility attributes: aria-label
    async waitForBrowseToolbarAriaLabelAttribute(expectedValue) {
        let locator = xpath.toolbar;
        await this.getBrowser().waitUntil(
            async () => {
                let text = await this.getAttribute(locator, 'aria-label');
                return text === expectedValue;
            },
            {
                timeout: appConst.shortTimeout,
                timeoutMsg: "Content Item preview toolbar should contain expected 'aria-label' attribute",
            },
        );
    }

    // returns the selected option in the 'Emulator dropdown' '100%', '375px', etc.
    async getSelectedOptionInEmulatorDropdown() {
        try {
            let locator = this.emulatorDropdown + '/span';
            await this.waitForElementDisplayed(locator, appConst.mediumTimeout);
            return await this.getText(locator);
        } catch (err) {
            await this.handleError(
                `Tried to get the selected option in Emulator dropdown.`,
                'err_emulator_dropdown',
                err,
            );
        }
    }

    // Expands the emulator menu:
    async clickOnEmulatorDropdown() {
        await this.waitForElementDisplayed(this.emulatorDropdown, appConst.mediumTimeout);
        return await this.clickOnElement(this.emulatorDropdown);
    }

    // Expands the emulator menu and clicks on a list-item by its name
    async selectOptionInEmulatorDropdown(optionName) {
        let optionSelector = xpath.previewToolbarMenuItem(optionName);
        await this.waitForElementDisplayed(this.emulatorDropdown, appConst.mediumTimeout);
        await this.clickOnElement(this.emulatorDropdown);
        await this.waitForElementDisplayed(optionSelector, appConst.mediumTimeout);
        return await this.clickOnElement(optionSelector);
    }

    // Gets the selected option in the 'Preview dropdown' Auto, Media, etc.
    async getSelectedOptionInPreviewWidget() {
        let locator = this.previewWidgetDropdown + '/span';
        await this.waitForElementDisplayed(locator, appConst.mediumTimeout);
        return await this.getText(locator);
    }

    // Clicks on the dropdown handle in the 'Preview dropdown' then clicks on a list-item by its name
    async selectOptionInPreviewWidget(optionName) {
        try {
            await this.waitForPreviewWidgetDropdownDisplayed();
            await this.clickOnElement(this.previewWidgetDropdown);
            let optionSelector = xpath.previewToolbarMenuItem(optionName);
            await this.waitForElementDisplayed(optionSelector);
            await this.clickOnElement(optionSelector);
            await this.pause(200);
        } catch (err) {
            await this.handleError(
                `Tried to select option in Preview Widget: ${optionName}`,
                'err_preview_widget',
                err,
            );
        }
    }

    async waitForPreviewWidgetDropdownDisplayed() {
        return await this.waitForElementDisplayed(this.previewWidgetDropdown, appConst.mediumTimeout);
    }

    async waitForPreviewDropdownNotDisplayed() {
        return await this.waitForElementNotDisplayed(this.previewWidgetDropdown, appConst.mediumTimeout);
    }

    async waitForToolbarNotDisplayed() {
        try {
            return await this.waitForElementNotDisplayed(xpath.toolbar, appConst.shortTimeout);
        } catch (err) {
            await this.handleError(`Preview panel toolbar should not be displayed`, 'err_preview_toolbar', err);
        }
    }

    // style for the iframe in the preview panel
    async getPreviewIframeStyle() {
        let locator = xpath.container + '//iframe';
        let classValue = await this.getAttribute(locator, 'style');
        return classValue;
    }

    // return items in the expanded emulator dropdown:
    async getEmulatorResolutions() {
        let locator = xpath.emulatorMenuItem;
        await this.waitUntilDisplayed(locator);
        await this.pause(300);
        return await this.getTextInDisplayedElements(locator);
    }

    // Waits for a text-component is displayed in iframe in Preview Panel
    async waitForTextComponentDisplayed() {
        try {
            let locator = "//section[@data-portal-component-type='text']/p";
            await this.waitForElementDisplayed(locator, appConst.mediumTimeout);
        } catch (err) {
            await this.handleError(
                `Text component should be displayed in Live View in Preview Panel: `,
                'err_text_component_prev',
                err,
            );
        }
    }

    // Iframe, get a text from the text component
    async getTextFromTextComponent(index) {
        try {
            let locator = "//section[@data-portal-component-type='text']/p";
            await this.waitForTextComponentDisplayed();
            let txtComponents = await this.findElements(locator);
            return await txtComponents[index].getText();
        } catch (err) {
            await this.handleError(
                `Tried to get a text from the text component in Preview Panel: `,
                'err_text_component_live_view',
                err,
            );
        }
    }

    // Waits until the text component in Live View shows the expected text, returns the actual text.
    // The preview is refreshed asynchronously after the content is saved in the wizard and its iframe may be reloaded,
    // so the frame is located again on every attempt. Call it from the main document - the method switches to the
    // text frame itself and stays in it.
    async waitForTextInTextComponent(expectedText, index = 0) {
        let frameLocator = xpath.container + "//iframe[contains(@class,'text')]";
        let textLocator = "//section[@data-portal-component-type='text']/p";
        let actualText = null;
        try {
            await this.getBrowser().waitUntil(
                async () => {
                    try {
                        await this.getBrowser().switchFrame(null);
                        let frames = await this.getDisplayedElements(frameLocator);
                        if (frames.length === 0) {
                            return false;
                        }
                        await this.getBrowser().switchFrame(frames[0]);
                        let txtComponents = await this.findElements(textLocator);
                        if (txtComponents.length <= index) {
                            return false;
                        }
                        actualText = await txtComponents[index].getText();
                        return actualText === expectedText;
                    } catch (err) {
                        // the iframe is being reloaded
                        return false;
                    }
                },
                { timeout: appConst.mediumTimeout, interval: 500 },
            );
            return actualText;
        } catch (err) {
            await this.handleError(
                `Preview Panel, text component - expected text: '${expectedText}', actual text: '${actualText}'`,
                'err_text_component_live_view',
                err,
            );
        }
    }
}

module.exports = ContentItemPreviewPanel;
