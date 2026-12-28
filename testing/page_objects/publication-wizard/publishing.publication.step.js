/**
 * Created on 16.12.2026
 */
const BasePublicationStep = require('./base.publication.step');
const { BUTTONS, COMMON, DROPDOWN } = require('../../libs/elements');
const appConst = require('../../libs/app_const');
const AssigneeSelectorDropdown = require('../components/selectors/assignee.selector.dropdown');
const DateTimePickerPopup = require('../wizardpanel/time/date.time.picker.popup');

const XPATH = {
    scheduleField: "//div[@data-component='PublicationScheduleField']",
    assignField: "//div[@data-component='PublicationAssignField']",
    titleField: "//div[@data-component='PublicationTitleField']",
    commentField: "//div[@data-component='PublicationCommentField']",
    checkboxLabel: "//div[@data-component='Checkbox']//label",
    // 'Description' is an input, 'Comment' (request publishing) is a text area:
    inputOrTextArea: '//*[self::input or self::textarea]',
    datePickerByLabel: (label) =>
        `//div[@data-component='DatePicker.Root' and descendant::label[contains(.,'${label}')]]`,
    datePickerTrigger: "//button[@data-component='DatePicker.Trigger']",
    assigneeTagLabel: "//*[@data-component='Tag.Label']",
    // The name of the required 'Assign to' field, it is displayed instead of the checkbox:
    fieldLabelName: "//div[@data-component='PublicationFieldLabel']/span",
};

const ONLINE_FROM = 'Online from';
const EXPIRES = 'Expires';

// The second step in the Publication Wizard: '2. Publishing'
class PublishingPublicationStep extends BasePublicationStep {
    constructor() {
        super('publishing', '2. Publishing');
    }

    get scheduledPublishCheckboxLabel() {
        return this.container + XPATH.scheduleField + XPATH.checkboxLabel;
    }

    get scheduledPublishCheckboxInput() {
        return this.container + XPATH.scheduleField + COMMON.INPUTS.CHECKBOX_INPUT;
    }

    get onlineFromInput() {
        return this.datePicker(ONLINE_FROM) + COMMON.INPUTS.INPUT;
    }

    get expiresInput() {
        return this.datePicker(EXPIRES) + COMMON.INPUTS.INPUT;
    }

    get assignToCheckboxLabel() {
        return this.container + XPATH.assignField + XPATH.checkboxLabel;
    }

    get assignToCheckboxInput() {
        return this.container + XPATH.assignField + COMMON.INPUTS.CHECKBOX_INPUT;
    }

    get assigneesInput() {
        return this.container + XPATH.assignField + COMMON.INPUTS.inputByAriaLabel('Assignees');
    }

    get titleInput() {
        return this.container + XPATH.titleField + COMMON.INPUTS.INPUT;
    }

    get titleLabel() {
        return this.container + XPATH.titleField + '//label';
    }

    get requiredAssignToLabel() {
        return this.container + XPATH.assignField + XPATH.fieldLabelName;
    }

    get commentInput() {
        return this.container + XPATH.commentField + XPATH.inputOrTextArea;
    }

    get commentLabel() {
        return this.container + XPATH.commentField + '//label';
    }

    datePicker(label) {
        return this.container + XPATH.scheduleField + XPATH.datePickerByLabel(label);
    }

    async waitForScheduledPublishCheckboxDisplayed() {
        try {
            return await this.waitForElementDisplayed(this.scheduledPublishCheckboxLabel);
        } catch (err) {
            await this.handleError(
                "Publishing step, 'Scheduled publish' checkbox should be displayed",
                'err_publishing_step_schedule_checkbox',
                err,
            );
        }
    }

    async waitForScheduledPublishCheckboxNotDisplayed() {
        try {
            return await this.waitForElementNotDisplayed(this.scheduledPublishCheckboxLabel);
        } catch (err) {
            await this.handleError(
                "Publishing step, 'Scheduled publish' checkbox should not be displayed",
                'err_publishing_step_schedule_checkbox',
                err,
            );
        }
    }

    async clickOnScheduledPublishCheckbox() {
        try {
            await this.waitForScheduledPublishCheckboxDisplayed();
            await this.clickOnElement(this.scheduledPublishCheckboxLabel);
            return await this.pause(300);
        } catch (err) {
            await this.handleError(
                "Publishing step, click on 'Scheduled publish' checkbox",
                'err_publishing_step_schedule_checkbox',
                err,
            );
        }
    }

    async isScheduledPublishCheckboxSelected() {
        await this.waitForScheduledPublishCheckboxDisplayed();
        return await this.isSelected(this.scheduledPublishCheckboxInput);
    }

    async waitForScheduleInputsDisplayed() {
        try {
            await this.waitForElementDisplayed(this.onlineFromInput);
            return await this.waitForElementDisplayed(this.expiresInput);
        } catch (err) {
            await this.handleError(
                "Publishing step, 'Online from' and 'Expires' inputs should be displayed",
                'err_publishing_step_schedule_inputs',
                err,
            );
        }
    }

    async waitForScheduleInputsNotDisplayed() {
        try {
            await this.waitForElementNotDisplayed(this.onlineFromInput);
            return await this.waitForElementNotDisplayed(this.expiresInput);
        } catch (err) {
            await this.handleError(
                "Publishing step, 'Online from' and 'Expires' inputs should not be displayed",
                'err_publishing_step_schedule_inputs',
                err,
            );
        }
    }

    // dateTime format: YYYY-MM-DD hh:mm
    async typeInOnlineFrom(dateTime) {
        try {
            return await this.typeTextInInput(this.onlineFromInput, dateTime);
        } catch (err) {
            await this.handleError(
                "Publishing step, type the date in 'Online from' input",
                'err_publishing_step_online_from',
                err,
            );
        }
    }

    // dateTime format: YYYY-MM-DD hh:mm
    async typeInExpires(dateTime) {
        try {
            return await this.typeTextInInput(this.expiresInput, dateTime);
        } catch (err) {
            await this.handleError(
                "Publishing step, type the date in 'Expires' input",
                'err_publishing_step_expires',
                err,
            );
        }
    }

    async getValueInOnlineFrom() {
        await this.waitForElementDisplayed(this.onlineFromInput);
        return await this.getTextInInput(this.onlineFromInput);
    }

    async getValueInExpires() {
        await this.waitForElementDisplayed(this.expiresInput);
        return await this.getTextInInput(this.expiresInput);
    }

    async showOnlineFromPickerPopup() {
        return await this.showPickerPopup(ONLINE_FROM);
    }

    async showExpiresPickerPopup() {
        return await this.showPickerPopup(EXPIRES);
    }

    async showPickerPopup(label) {
        try {
            let locator = this.datePicker(label) + XPATH.datePickerTrigger;
            await this.waitForElementDisplayed(locator);
            await this.clickOnElement(locator);
            let dateTimePickerPopup = new DateTimePickerPopup();
            return await dateTimePickerPopup.waitForLoaded();
        } catch (err) {
            await this.handleError(
                `Publishing step, '${label}' picker popup should be opened`,
                'err_publishing_step_picker_popup',
                err,
            );
        }
    }

    async clickOnOkInPickerPopup() {
        let dateTimePickerPopup = new DateTimePickerPopup();
        return await dateTimePickerPopup.clickOnOkButton();
    }

    async getOnlineFromValidationMessage() {
        return await this.getScheduleValidationMessage(ONLINE_FROM);
    }

    async getExpiresValidationMessage() {
        return await this.getScheduleValidationMessage(EXPIRES);
    }

    async getScheduleValidationMessage(label) {
        try {
            let locator = this.datePicker(label) + COMMON.INPUTS.VALIDATION_RECORDING;
            await this.waitForElementDisplayed(locator);
            return await this.getText(locator);
        } catch (err) {
            await this.handleError(
                `Publishing step, validation message should be displayed for '${label}'`,
                'err_publishing_step_schedule_validation',
                err,
            );
        }
    }

    async waitForOnlineFromValidationMessageNotDisplayed() {
        return await this.waitForElementNotDisplayed(this.datePicker(ONLINE_FROM) + COMMON.INPUTS.VALIDATION_RECORDING);
    }

    async waitForExpiresValidationMessageNotDisplayed() {
        return await this.waitForElementNotDisplayed(this.datePicker(EXPIRES) + COMMON.INPUTS.VALIDATION_RECORDING);
    }

    // When assigning is required, the selector is displayed without the checkbox:
    async clickOnAssignToCheckbox() {
        try {
            await this.waitForElementDisplayed(this.assignToCheckboxLabel);
            await this.clickOnElement(this.assignToCheckboxLabel);
            return await this.pause(300);
        } catch (err) {
            await this.handleError(
                "Publishing step, click on 'Assign to' checkbox",
                'err_publishing_step_assign_checkbox',
                err,
            );
        }
    }

    async isAssignToCheckboxSelected() {
        await this.waitForElementDisplayed(this.assignToCheckboxLabel);
        return await this.isSelected(this.assignToCheckboxInput);
    }

    async waitForAssignToCheckboxNotDisplayed() {
        try {
            return await this.waitForElementNotDisplayed(this.assignToCheckboxLabel);
        } catch (err) {
            await this.handleError(
                "Publishing step, 'Assign to' checkbox should not be displayed",
                'err_publishing_step_assign_checkbox',
                err,
            );
        }
    }

    // Returns 'Assign to (Required)', the label is displayed without the checkbox when assigning is required
    async getRequiredAssignToLabel() {
        await this.waitForElementDisplayed(this.requiredAssignToLabel);
        return await this.getText(this.requiredAssignToLabel);
    }

    async waitForAssigneesInputDisplayed() {
        try {
            return await this.waitForElementDisplayed(this.assigneesInput);
        } catch (err) {
            await this.handleError(
                'Publishing step, Assignees input should be displayed',
                'err_publishing_step_assignees_input',
                err,
            );
        }
    }

    async waitForAssigneesInputNotDisplayed() {
        return await this.waitForElementNotDisplayed(this.assigneesInput);
    }

    async selectUserInAssignees(userDisplayName) {
        try {
            await this.waitForAssigneesInputDisplayed();
            await this.typeTextInInput(this.assigneesInput, userDisplayName);
            const selectedTags = this.container + XPATH.assignField + XPATH.assigneeTagLabel;
            // Filtering can move an option between mouse-down and mouse-up. Enter waits for the
            // selector's current search results; confirm the tag before leaving the field.
            await this.browser.waitUntil(
                async () => {
                    if ((await this.getTextInDisplayedElements(selectedTags)).includes(userDisplayName)) {
                        return true;
                    }
                    if (!(await this.isElementDisplayed(DROPDOWN.optionByDisplayName(userDisplayName)))) {
                        return false;
                    }
                    await this.browser.keys('Enter');
                    return (await this.getTextInDisplayedElements(selectedTags)).includes(userDisplayName);
                },
                {
                    timeout: appConst.mediumTimeout,
                    interval: 100,
                    timeoutMsg: `Publishing step, '${userDisplayName}' should be selected in Assignees`,
                },
            );
            // The list of options stays open after a pick and can cover the fields below, click outside to close it:
            await this.clickOnElement(this.dialogTitle);
            return await this.pause(300);
        } catch (err) {
            await this.handleError(
                `Publishing step, select the user '${userDisplayName}' in Assignees`,
                'err_publishing_step_select_assignee',
                err,
            );
        }
    }

    async typeTextInAssigneesFilterInput(text) {
        try {
            await this.waitForAssigneesInputDisplayed();
            await this.typeTextInInput(this.assigneesInput, text);
            return await this.pause(300);
        } catch (err) {
            await this.handleError(
                `Publishing step, type the text in Assignees filter input: ${text}`,
                'err_publishing_step_assignees_filter',
                err,
            );
        }
    }

    // Returns display names of the filtered options, or an empty array when 'No results' is displayed
    async getOptionsInAssigneesDropdownList() {
        let assigneeSelector = new AssigneeSelectorDropdown();
        return await assigneeSelector.getPrincipalsDisplayNameInOptions();
    }

    async isAssignToCheckboxDisplayed() {
        return await this.isElementDisplayed(this.assignToCheckboxLabel);
    }

    async getSelectedAssignees() {
        try {
            let locator = this.container + XPATH.assignField + XPATH.assigneeTagLabel;
            await this.waitForElementDisplayed(locator);
            return await this.getTextInDisplayedElements(locator);
        } catch (err) {
            await this.handleError('Publishing step, get the selected assignees', 'err_publishing_step', err);
        }
    }

    async clickOnRemoveAssigneeIcon(userDisplayName) {
        try {
            let locator = this.container + XPATH.assignField + BUTTONS.buttonAriaLabel(`Remove ${userDisplayName}`);
            await this.waitForElementDisplayed(locator);
            await this.clickOnElement(locator);
            return await this.pause(300);
        } catch (err) {
            await this.handleError(
                `Publishing step, remove the assignee '${userDisplayName}'`,
                'err_publishing_step_remove_assignee',
                err,
            );
        }
    }

    // 'Title' of the publish request:
    async waitForTitleInputDisplayed() {
        try {
            return await this.waitForElementDisplayed(this.titleInput);
        } catch (err) {
            await this.handleError(
                "Publishing step, 'Title' input should be displayed",
                'err_publishing_step_title',
                err,
            );
        }
    }

    async waitForTitleInputNotDisplayed() {
        return await this.waitForElementNotDisplayed(this.titleInput);
    }

    // Returns 'Title (Required)'
    async getTitleLabel() {
        await this.waitForElementDisplayed(this.titleLabel);
        return await this.getText(this.titleLabel);
    }

    async typeTextInTitleInput(text) {
        try {
            await this.waitForTitleInputDisplayed();
            return await this.typeTextInInput(this.titleInput, text);
        } catch (err) {
            await this.handleError("Publishing step, type the text in 'Title'", 'err_publishing_step_type_title', err);
        }
    }

    async getTextInTitleInput() {
        await this.waitForTitleInputDisplayed();
        return await this.getTextInInput(this.titleInput);
    }

    // 'Description' (publish, schedule) or 'Comment' (request publishing):
    async waitForCommentInputDisplayed() {
        try {
            return await this.waitForElementDisplayed(this.commentInput);
        } catch (err) {
            await this.handleError(
                "Publishing step, 'Description' or 'Comment' input should be displayed",
                'err_publishing_step_comment',
                err,
            );
        }
    }

    async typeTextInCommentInput(text) {
        try {
            await this.waitForCommentInputDisplayed();
            return await this.typeTextInInput(this.commentInput, text);
        } catch (err) {
            await this.handleError(
                "Publishing step, type the text in 'Description' or 'Comment'",
                'err_publishing_step_type_comment',
                err,
            );
        }
    }

    async getTextInCommentInput() {
        await this.waitForCommentInputDisplayed();
        return await this.getTextInInput(this.commentInput);
    }

    // Returns 'Description' or 'Comment', followed by ' (Required)' when the field is required
    async getCommentLabel() {
        await this.waitForElementDisplayed(this.commentLabel);
        return await this.getText(this.commentLabel);
    }
}

module.exports = PublishingPublicationStep;
