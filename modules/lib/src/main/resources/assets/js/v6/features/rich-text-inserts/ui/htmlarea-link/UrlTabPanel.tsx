import { Checkbox, Input, RequiredFieldIndicator, Selector, usePrefixedId } from '@enonic/ui';
import { useId, type ReactElement } from 'react';
import { useI18n } from '../../../../shared/lib/hooks/useI18n';
import { type UrlProtocol, useHtmlAreaLinkDialogContext } from './HtmlAreaLinkDialogContext';

const COMPONENT_NAME = 'UrlTabPanel';

const PROTOCOLS: { value: UrlProtocol; label: string }[] = [
    { value: 'https://', label: 'Https' },
    { value: 'http://', label: 'Http' },
    { value: 'ftp://', label: 'Ftp' },
    { value: 'tel:', label: 'Tel' },
];

export const UrlTabPanel = (): ReactElement => {
    const {
        state: { urlProtocol, urlValue, urlInputPrefix, urlTarget },
        validationErrors: errors,
        setUrlProtocol,
        setUrlValue,
        setUrlTarget,
    } = useHtmlAreaLinkDialogContext();

    const inputId = useId();
    const prefixedInputId = usePrefixedId(inputId);
    const urlLabel = useI18n('dialog.link.formitem.url');
    const openInNewTabLabel = useI18n('dialog.link.formitem.openinnewtab');
    const relativeLabel = useI18n('dialog.link.urlprotocols.relative');

    return (
        <div data-component={COMPONENT_NAME} className="flex flex-col gap-4 pt-4">
            <div className="flex flex-col">
                <label
                    htmlFor={prefixedInputId}
                    className="mb-2 block text-base font-semibold text-main [overflow-wrap:anywhere]"
                >
                    {urlLabel}
                    <RequiredFieldIndicator />
                </label>
                <div className="flex gap-2">
                    <Selector.Root value={urlProtocol} onValueChange={(val) => setUrlProtocol(val as UrlProtocol)}>
                        <Selector.Trigger className="w-fit shrink-0">
                            <span className="flex-1">{urlProtocol || relativeLabel}</span>
                            <Selector.Icon />
                        </Selector.Trigger>
                        <Selector.Content onPointerDown={(event) => event.stopPropagation()}>
                            <Selector.Viewport>
                                {PROTOCOLS.map((p) => (
                                    <Selector.Item key={p.value} value={p.value}>
                                        <Selector.ItemText>{p.label}</Selector.ItemText>
                                        <Selector.ItemIndicator />
                                    </Selector.Item>
                                ))}
                                <Selector.Item value="">
                                    <Selector.ItemText>{relativeLabel}</Selector.ItemText>
                                    <Selector.ItemIndicator />
                                </Selector.Item>
                            </Selector.Viewport>
                        </Selector.Content>
                    </Selector.Root>
                    <Input
                        id={inputId}
                        value={urlInputPrefix + urlValue}
                        required
                        aria-required={true}
                        aria-label={urlLabel}
                        error={errors.url}
                        onChange={(e) =>
                            setUrlValue(e.currentTarget.value, 'inputType' in e && e.inputType === 'insertFromPaste')
                        }
                        className="flex-1"
                    />
                </div>
            </div>
            <Checkbox
                checked={urlTarget}
                onCheckedChange={(checked) => setUrlTarget(checked === true)}
                label={openInNewTabLabel}
            />
        </div>
    );
};

UrlTabPanel.displayName = COMPONENT_NAME;
