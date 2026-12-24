/**
 * Created on 16.12.2026
 */
const Page = require('../page');
const appConst = require('../../libs/app_const');
const { BUTTONS } = require('../../libs/elements');

const XPATH = {
    container: "//div[@role='dialog' and descendant::header[@data-component='PublicationDialogHeader']]",
    // The steps are replaced with the progress content while the publishing task is running:
    openedDialog: "//*[@data-component='PublicationDialogHeader' or @data-component='PublicationProgressContent']",
    dialogTitle: "//h2[@data-component='Dialog.Title']",
    footer: "//div[@data-component='PublicationDialogFooter']",
    previousButton: "//button[@data-component='Stepper.Previous']",
    nextButton: "//button[@data-component='Stepper.Next']",
    stepDot: (stepNumber) => `//button[@role='tab' and @aria-label='Go to step ${stepNumber}']`,
    // All steps are present in the DOM, the inactive ones have the 'hidden' attribute:
    stepPanel: (stepId) => `//div[@data-component='Dialog.StepContent' and @data-registry-id='${stepId}']`,
};

// Header, footer and navigation, they are common for all steps in the Publication Wizard
class BasePublicationStep extends Page {
    // stepId: 'items' | 'publishing' | 'summary', title: e.g. '1. Items'
    constructor(stepId, title) {
        super();
        this.stepId = stepId;
        this.title = title;
    }

    get container() {
        return XPATH.container + XPATH.stepPanel(this.stepId);
    }

    get footer() {
        return XPATH.container + XPATH.footer;
    }

    get dialogTitle() {
        return XPATH.container + XPATH.dialogTitle;
    }

    get closeButton() {
        return XPATH.container + BUTTONS.buttonAriaLabel('Close');
    }

    get previousButton() {
        return this.footer + XPATH.previousButton;
    }

    get nextButton() {
        return this.footer + XPATH.nextButton;
    }

    async waitForLoaded() {
        try {
            await this.waitForElementDisplayed(this.dialogTitle + `[text()='${this.title}']`);
            await this.waitForElementDisplayed(this.container);
            return await this.pause(300);
        } catch (err) {
            await this.handleError(
                `Publication Wizard, step '${this.title}' should be loaded`,
                `err_publication_${this.stepId}_step`,
                err,
            );
        }
    }

    // Waits until the dialog is closed, the progress of the publishing task included:
    async waitForDialogClosed() {
        try {
            await this.waitForElementNotDisplayed(XPATH.openedDialog, appConst.longTimeout);
            return await this.pause(500);
        } catch (err) {
            await this.handleError(
                'Publication Wizard, the dialog should be closed',
                'err_close_publication_wizard',
                err,
            );
        }
    }

    async getDialogTitle() {
        await this.waitForElementDisplayed(this.dialogTitle);
        return await this.getText(this.dialogTitle);
    }

    async clickOnCloseButton() {
        try {
            await this.waitForElementDisplayed(this.closeButton);
            return await this.clickOnElement(this.closeButton);
        } catch (err) {
            await this.handleError(
                "Publication Wizard, click on 'Close' button",
                'err_publication_wizard_close_btn',
                err,
            );
        }
    }

    async clickOnPreviousButton() {
        try {
            await this.waitForElementDisplayed(this.previousButton);
            await this.waitForElementEnabled(this.previousButton);
            await this.clickOnElement(this.previousButton);
            return await this.pause(300);
        } catch (err) {
            await this.handleError(
                "Publication Wizard, click on 'Previous' button",
                'err_publication_wizard_previous_btn',
                err,
            );
        }
    }

    async clickOnNextButton() {
        try {
            await this.waitForNextButtonEnabled();
            await this.clickOnElement(this.nextButton);
            return await this.pause(300);
        } catch (err) {
            await this.handleError(
                "Publication Wizard, click on 'Next' button",
                'err_publication_wizard_next_btn',
                err,
            );
        }
    }

    async waitForPreviousButtonDisplayed() {
        return await this.waitForElementDisplayed(this.previousButton);
    }

    // The button is invisible in the first step:
    async waitForPreviousButtonNotDisplayed() {
        return await this.waitForElementNotDisplayed(this.previousButton);
    }

    async waitForNextButtonEnabled() {
        try {
            await this.waitForElementDisplayed(this.nextButton);
            return await this.waitForElementEnabled(this.nextButton, appConst.longTimeout);
        } catch (err) {
            await this.handleError(
                "Publication Wizard, 'Next' button should be enabled",
                'err_publication_wizard_next_btn_enabled',
                err,
            );
        }
    }

    // The button is replaced with the submit button in the last step:
    async waitForNextButtonNotDisplayed() {
        try {
            return await this.waitForElementNotDisplayed(this.nextButton);
        } catch (err) {
            await this.handleError(
                "Publication Wizard, 'Next' button should not be displayed",
                'err_publication_wizard_next_btn_visible',
                err,
            );
        }
    }

    async waitForPreviousButtonEnabled() {
        try {
            await this.waitForElementDisplayed(this.previousButton);
            return await this.waitForElementEnabled(this.previousButton);
        } catch (err) {
            await this.handleError(
                "Publication Wizard, 'Previous' button should be enabled",
                'err_publication_wizard_previous_btn_enabled',
                err,
            );
        }
    }

    async waitForNextButtonDisabled() {
        try {
            await this.waitForElementDisplayed(this.nextButton);
            return await this.waitForElementDisabled(this.nextButton);
        } catch (err) {
            await this.handleError(
                "Publication Wizard, 'Next' button should be disabled",
                'err_publication_wizard_next_btn_disabled',
                err,
            );
        }
    }

    // Clicks on the dot in the footer, stepNumber: 1, 2 or 3
    async clickOnStepDot(stepNumber) {
        try {
            let locator = this.footer + XPATH.stepDot(stepNumber);
            await this.waitForElementDisplayed(locator);
            await this.waitForElementEnabled(locator);
            await this.clickOnElement(locator);
            return await this.pause(300);
        } catch (err) {
            await this.handleError(
                `Publication Wizard, click on the dot of the step ${stepNumber}`,
                'err_publication_wizard_step_dot',
                err,
            );
        }
    }
}

module.exports = BasePublicationStep;
