/**
 * Created on 12.03.2026
 */
const OccurrencesFormView = require('../wizardpanel/occurrences.form.view');
const { COMMON } = require('../../libs/elements');

const XPATH = {
    dataComponentDateInput:
        "//div[@role='button']//div[@data-component='DateInput'] | //div[@data-component='DateInput' and not(ancestor::div[@role='button'])]",
};

class DateForm extends OccurrencesFormView {
    get dateInput() {
        return COMMON.INPUTS.FORM_RENDERER_DATA_COMPONENT + XPATH.dataComponentDateInput + COMMON.INPUTS.INPUT;
    }

    async clearDateInput(index) {
        let dateElements = await this.getDisplayedElements(this.dateInput);
        await this.clearInputTextElement(dateElements[index]);
        await this.pause(300);
    }

    async typeDate(index, value) {
        let dateElements = await this.getDisplayedElements(this.dateInput);
        for (const ch of value) {
            await dateElements[index].addValue(ch);
            await this.pause(20);
        }
        return await this.pause(200);
    }

    async getValueInDateInput(index) {
        let dateTimeElements = await this.getDisplayedElements(this.dateInput);
        const value = await dateTimeElements[index].getValue();
        return value;
    }
}

module.exports = DateForm;
