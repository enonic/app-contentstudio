import { Input, RadioGroup, RequiredFieldIndicator } from '@enonic/ui';
import { type ReactElement, useCallback, useId } from 'react';
import { useI18n } from '../../../../shared/lib/hooks/useI18n';
import { useHtmlAreaImageDialogContext } from './HtmlAreaImageDialogContext';

export const ImageAccessibilityField = (): ReactElement => {
    const {
        state: { accessibility, altText, showValidation },
        validationErrors,
        setAccessibility,
        setAltText,
    } = useHtmlAreaImageDialogContext();

    const labelId = useId();
    const accessibilityTitle = useI18n('dialog.image.accessibility.title');
    const decorativeLabel = useI18n('dialog.image.accessibility.decorative');
    const informativeLabel = useI18n('dialog.image.accessibility.informative');
    const altTextPlaceholder = useI18n('dialog.image.accessibility.informative.placeholder');

    const accessibilityError = showValidation ? validationErrors.accessibility : undefined;
    const altTextError = showValidation ? validationErrors.altText : undefined;

    const scrollRef = useCallback((node: HTMLDivElement | null) => {
        if (node) {
            requestAnimationFrame(() => {
                node.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
            });
        }
    }, []);

    return (
        <div className="flex flex-col gap-2">
            <RadioGroup.Root
                className="group/field"
                aria-labelledby={labelId}
                aria-required={true}
                name="image-accessibility"
                value={accessibility}
                onValueChange={(value) => {
                    setAccessibility(value as 'decorative' | 'informative');
                }}
                error={!!accessibilityError}
                errorMessage={accessibilityError}
                required
            >
                <div className="flex items-center gap-1">
                    <span id={labelId} className="text-sm font-medium">
                        {accessibilityTitle}
                    </span>
                    <RequiredFieldIndicator className="text-error" />
                </div>
                <RadioGroup.Item value="decorative">
                    <RadioGroup.Indicator />
                    <span>{decorativeLabel}</span>
                </RadioGroup.Item>
                <RadioGroup.Item value="informative">
                    <RadioGroup.Indicator />
                    <span>{informativeLabel}</span>
                </RadioGroup.Item>
            </RadioGroup.Root>

            <div ref={scrollRef}>
                <Input
                    aria-label={altTextPlaceholder}
                    aria-required={accessibility === 'informative' || undefined}
                    value={altText}
                    placeholder={altTextPlaceholder}
                    onChange={(event) => setAltText(event.currentTarget.value)}
                    error={altTextError}
                    disabled={accessibility !== 'informative'}
                />
            </div>
        </div>
    );
};

ImageAccessibilityField.displayName = 'ImageAccessibilityField';
