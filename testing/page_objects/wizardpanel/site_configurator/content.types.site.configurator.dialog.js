const BaseSiteConfiguratorDialog = require('./base.site.configurator.dialog');
const { BUTTONS, COMMON, DROPDOWN } = require('../../../libs/elements');
const appConst = require('../../../libs/app_const');
const HtmlAreaForm = require('../htmlarea.form.panel');

const XPATH = {
    container: `//div[@data-component='Dialog.Content']`,
    ckeWrapper: "//div[@data-name='CKEditorWrapper']",
    // help text is the second line of the InputLabel:
    inputHelpText: "//div[@data-component='InputLabel']/div[contains(@class,'text-subtle')]",
    selectedImageDisplayName: "//div[@data-component='ImageSelectorItemView']//span[contains(@class,'font-semibold')]",
    selectedImageByDisplayName: (displayName) =>
        `//div[@data-component='ImageSelectorItemView']//span[contains(@class,'font-semibold') and text()='${displayName}']`,
    getTextInHtmlArea: (id) => `return CKEDITOR.instances['${id}'].getData()`,
    typeText: (id, text) => `CKEDITOR.instances['${id}'].setData('${text}')`,
};

// Site configurator dialog of 'All Content Types App':
// 'Background image', 'Max posts per page', 'Posts folder', 'Footer text' (htmlArea), 'Comments sort', 'Disallow login'
class ContentTypesSiteConfiguratorDialog extends BaseSiteConfiguratorDialog {
    get imageSelectorUploadButton() {
        return (
            XPATH.container +
            COMMON.INPUTS.inputFieldByLabel('Background image') +
            DROPDOWN.SELECTOR_UPLOAD_BUTTON +
            BUTTONS.buttonAriaLabel('Upload media')
        );
    }

    get maxPostsTextInput() {
        return XPATH.container + COMMON.INPUTS.inputFieldByLabel('Max posts per page') + '//input';
    }

    // 'Add' (new content) button in 'Posts folder' content selector:
    get addNewContentButton() {
        return XPATH.container + COMMON.INPUTS.inputFieldByLabel('Posts folder') + BUTTONS.buttonAriaLabel('Add');
    }

    async waitForImageUploadButtonDisplayed() {
        try {
            return await this.waitForElementDisplayed(this.imageSelectorUploadButton);
        } catch (err) {
            await this.handleError(`Site Configurator Dialog - 'Upload media' button`, 'err_site_conf_upload', err);
        }
    }

    // Uploads the image at the absolute path through the hidden file input of 'Background image' selector
    // ('Upload media' button itself only opens the browser's file chooser, which WebDriver cannot drive).
    // addValue, not setValue: the input is visually hidden ('sr-only') and there is nothing to clear.
    async uploadBackgroundImage(filePath) {
        try {
            const locator =
                XPATH.container +
                COMMON.INPUTS.inputFieldByLabel('Background image') +
                DROPDOWN.SELECTOR_UPLOAD_BUTTON +
                "//input[@type='file']";
            const fileInput = await this.findElement(locator);
            await fileInput.addValue(filePath);
            return await this.pause(500);
        } catch (err) {
            await this.handleError(`Site Configurator Dialog - uploading '${filePath}'`, 'err_site_conf_upload', err);
        }
    }

    // The uploaded image gets selected in 'Background image' selector:
    async waitForBackgroundImageSelected(imageDisplayName) {
        try {
            const locator =
                XPATH.container +
                COMMON.INPUTS.inputFieldByLabel('Background image') +
                XPATH.selectedImageByDisplayName(imageDisplayName);
            return await this.waitForElementDisplayed(locator, appConst.longTimeout);
        } catch (err) {
            await this.handleError(
                `Site Configurator Dialog - image '${imageDisplayName}' should be selected in 'Background image'`,
                'err_site_conf_image_selected',
                err,
            );
        }
    }

    // Display names of the selected images in 'Background image' selector:
    async getSelectedBackgroundImages() {
        const locator =
            XPATH.container + COMMON.INPUTS.inputFieldByLabel('Background image') + XPATH.selectedImageDisplayName;
        return await this.getTextInDisplayedElements(locator);
    }

    async typeTextInMaxPostsInput(number) {
        try {
            await this.waitForElementDisplayed(this.maxPostsTextInput, appConst.shortTimeout);
            return await this.typeTextInInput(this.maxPostsTextInput, number);
        } catch (err) {
            await this.handleError(`Site Configurator Dialog - 'Max posts per page' input`, 'err_site_conf_posts', err);
        }
    }

    async getTextInMaxPostsInput() {
        try {
            await this.waitForElementDisplayed(this.maxPostsTextInput, appConst.shortTimeout);
            return await this.getTextInInput(this.maxPostsTextInput);
        } catch (err) {
            await this.handleError(`Site Configurator Dialog - 'Max posts per page' input`, 'err_site_conf_posts', err);
        }
    }

    async clickOnAddNewContentButton() {
        try {
            await this.waitForElementDisplayed(this.addNewContentButton);
            await this.clickOnElement(this.addNewContentButton);
        } catch (err) {
            await this.handleError(
                `Site Configurator Dialog - 'Add' button in 'Posts folder'`,
                'err_site_conf_add',
                err,
            );
        }
    }

    async clickInTextArea() {
        let locator = XPATH.container + XPATH.ckeWrapper;
        await this.waitForElementDisplayed(locator);
        await this.clickOnElement(locator);
        await this.pause(100);
    }

    async showToolbarAndClickOnInsertImageButton() {
        try {
            await this.clickInTextArea();
            let insertImageButton = XPATH.container + COMMON.CKE.insertImageButton;
            await this.waitForElementDisplayed(insertImageButton);
            await this.clickOnElement(insertImageButton);
            return await this.pause(300);
        } catch (err) {
            await this.handleError(
                `Site Configurator Dialog - error clicking on Insert Image button`,
                'err_insert_image_button',
                err,
            );
        }
    }

    async showToolbarAndClickOnInsertLinkButton() {
        try {
            let htmlAreaForm = new HtmlAreaForm(XPATH.container);
            await htmlAreaForm.showToolbarAndClickOnInsertLinkButton();
        } catch (err) {
            await this.handleError(
                `Site Configurator Dialog - error clicking on Insert Link button`,
                'err_insert_link_button',
                err,
            );
        }
    }

    async getIdOfHtmlAreas() {
        let elements = await this.findElements(XPATH.container + COMMON.CKE.textAreaElement);
        let ids = [];
        for (const item of elements) {
            ids.push(await item.getAttribute('id'));
        }
        return ids;
    }

    async getTextInHtmlArea(index) {
        let ids = await this.getIdOfHtmlAreas();
        return await this.execute(XPATH.getTextInHtmlArea(ids[index]));
    }

    async insertTextInHtmlArea(index, text) {
        let ids = await this.getIdOfHtmlAreas();
        await this.execute(XPATH.typeText(ids[index], text));
        return await this.pause(300);
    }

    // Returns the help text of the htmlArea ('Footer text' input) - 'text for the footer':
    async getHelpTextForHtmlArea() {
        try {
            let locator = XPATH.container + COMMON.INPUTS.inputFieldByLabel('Footer text') + XPATH.inputHelpText;
            await this.waitForElementDisplayed(locator);
            return await this.getTextInDisplayedElements(locator);
        } catch (err) {
            await this.handleError(`Site Configurator Dialog - help text of the htmlArea`, 'err_site_conf_help', err);
        }
    }
}

module.exports = ContentTypesSiteConfiguratorDialog;
