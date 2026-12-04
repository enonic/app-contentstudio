import { Separator } from '@enonic/ui';
import { useStore } from '@nanostores/preact';
import React, { type ReactElement } from 'react';
import { useI18n } from '../../../../shared/lib/hooks/useI18n';
import { $contextContent } from '../../model/contextContent.store';
import { createContentScheduleProperties } from './contentProperties';

const DETAILS_WIDGET_SCHEDULE_SECTION_NAME = 'DetailsWidgetScheduleSection';

export const DetailsWidgetScheduleSection = (): ReactElement => {
    const content = useStore($contextContent);
    const titleText = useI18n('field.contextPanel.details.sections.schedule');

    const properties = content ? createContentScheduleProperties(content) : [];

    if (properties.length === 0) return null;

    return (
        <section data-component={DETAILS_WIDGET_SCHEDULE_SECTION_NAME} className="flex flex-col gap-5">
            <Separator label={titleText} />
            <div className="grid grid-cols-[max-content_1fr] items-center justify-start gap-y-2.5 gap-x-7.5 relative pr-5">
                {properties.map(({ id, label, value }) => (
                    <React.Fragment key={id}>
                        <span className="text-xs text-subtle">{label}</span>
                        <span className="text-xs truncate " title="">
                            {value}
                        </span>
                    </React.Fragment>
                ))}
            </div>
        </section>
    );
};

DetailsWidgetScheduleSection.displayName = DETAILS_WIDGET_SCHEDULE_SECTION_NAME;
