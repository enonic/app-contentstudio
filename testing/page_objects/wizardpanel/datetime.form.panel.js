/**
 * Created on 30.03.2021.
 */

const OccurrencesFormView = require('../wizardpanel/occurrences.form.view');
const { COMMON } = require('../../libs/elements');
const appConst = require('../../libs/app_const');

const XPATH = {
    dataComponentInput: "//div[@data-component='InstantInput' or @data-component='DateTimeInput']",
    datePickerTrigger: "//button[@data-component='DatePicker.Trigger']",
};

class DateTimeForm extends OccurrencesFormView {
    get dateTimeInput() {
        return COMMON.INPUTS.FORM_RENDERER_DATA_COMPONENT + XPATH.dataComponentInput + COMMON.INPUTS.INPUT;
    }

    get datePickerTrigger() {
        return COMMON.INPUTS.FORM_RENDERER_DATA_COMPONENT + XPATH.dataComponentInput + XPATH.datePickerTrigger;
    }

    async typeDatetime(index, value) {
        let dateTimeElements = await this.getDisplayedElements(this.dateTimeInput);
        for (const ch of value) {
            await dateTimeElements[index].addValue(ch);
            await this.pause(20);
        }
        return await this.pause(300);
    }

    // Gets array of values from DateTime inputs, if there are more than one
    async getDateTimes() {
        let values = [];
        let dateTimeElements = await this.findElements(this.dateTimeInput);
        if (dateTimeElements.length === 0) {
            throw new Error('Date time Form - DateTime inputs were not found!');
        }
        for (const item of dateTimeElements) {
            values.push(await item.getValue());
        }
        return values;
    }

    // 'Open date picker' button (calendar icon) next to the dateTime input:
    async getPickerTrigger(index = 0) {
        await this.waitForElementDisplayed(this.datePickerTrigger, appConst.mediumTimeout);
        let triggerElements = await this.getDisplayedElements(this.datePickerTrigger);
        if (triggerElements[index] === undefined) {
            throw new Error(`DateTime Form - 'Open date picker' button was not found at index: ${index}`);
        }
        return triggerElements[index];
    }

    // Clicks on the 'Open date picker' button - opens the picker popup, or closes the opened one:
    async showPicker(index = 0) {
        try {
            let trigger = await this.getPickerTrigger(index);
            await trigger.click();
            return await this.pause(300);
        } catch (err) {
            await this.handleError(
                `DateTime Form - click on 'Open date picker' button`,
                'err_click_on_picker_trigger',
                err,
            );
        }
    }

    // Returns an attribute of the 'Open date picker' button: 'title', 'aria-label', 'aria-expanded'...
    async getPickerTriggerAttribute(attribute, index = 0) {
        try {
            let trigger = await this.getPickerTrigger(index);
            return await trigger.getAttribute(attribute);
        } catch (err) {
            await this.handleError(
                `DateTime Form - '${attribute}' attribute of 'Open date picker' button`,
                'err_picker_trigger_attribute',
                err,
            );
        }
    }

    // 'aria-expanded' of the 'Open date picker' button is 'true' while the picker popup is opened:
    async waitForPickerTriggerExpanded(expanded, index = 0) {
        try {
            await this.getBrowser().waitUntil(
                async () => {
                    let trigger = await this.getPickerTrigger(index);
                    return (await trigger.getAttribute('aria-expanded')) === String(expanded);
                },
                {
                    timeout: appConst.mediumTimeout,
                    timeoutMsg: `'aria-expanded' of 'Open date picker' button should be '${expanded}'`,
                },
            );
        } catch (err) {
            await this.handleError(
                `DateTime Form - 'Open date picker' button, expanded: ${expanded}`,
                'err_picker_trigger_expanded',
                err,
            );
        }
    }
}

module.exports = DateTimeForm;
