"use client";

import {useEffect, useState} from "react";
import {CalendarDays, Check, Info} from "lucide-react";
import {Tooltip as TooltipPrimitive} from "radix-ui";
import {ExpirationCalendarPicker} from "@/components/links/ExpirationCalendarPicker";
import {LazyExpirationMobilePicker, preloadExpirationMobilePicker} from "@/components/links/LazyExpirationMobilePicker";
import {LinkOptionForm, type LinkOptionFormVariant} from "@/components/links/LinkOptionForm";
import {Button} from "@/components/ui/button";
import {FieldError} from "@/components/ui/field-error";
import {Input} from "@/components/ui/input";
import {Tooltip, TooltipContent, TooltipTrigger} from "@/components/ui/tooltip";
import {FOCUS_RING_CLASS, INFO_TOOLTIP_CONTENT_CLASS, LINK_EXPIRATION_COPY, LINK_EXPIRATION_URL_MAX_LENGTH} from "@/lib/constants";
import {
    checkExpirationUrl,
    formatExpirationInput,
    getExpirationDateError,
    parseExpirationText,
    resolveExpiresTimestamp,
} from "@/lib/link-expiration";
import {formatFullDateTime} from "@/lib/format";
import {logger} from "@/lib/logger";
import type {LinkExpiration} from "@/lib/types";
import {focusElementById} from "@/lib/utils";

interface LinkExpirationOptionFormProps {
    variant: LinkOptionFormVariant;
    dateInputId: string;
    urlInputId: string;
    /** The expiration the link has now; `null` while it never expires. */
    savedExpiration: LinkExpiration | null;
    onSave: (expiration: LinkExpiration) => void;
    onRemove: () => void;
    onCancel: () => void;
}

interface ParsedText {
    text: string;
    date: Date | null;
    /** When it was read: "in 1 hour" and the past check both count from here. */
    parsedAt: Date;
}

async function readExpirationText(text: string, parsedAt: Date): Promise<ParsedText> {
    try {
        return {text, date: await parseExpirationText(text, parsedAt), parsedAt};
    } catch (error) {
        logger.error("Failed to load the date parser", error);
        return {text, date: null, parsedAt};
    }
}

/** The parser loads on first use, so the result trails the text; `null` until it matches the current text. */
function useParsedExpirationText(text: string): ParsedText | null {
    const [parsed, setParsed] = useState<ParsedText | null>(null);
    useEffect(() => {
        let isCancelled = false;
        void readExpirationText(text, new Date()).then((result) => {
            if (!isCancelled) setParsed(result);
        });
        return () => {
            isCancelled = true;
        };
    }, [text]);
    return parsed !== null && parsed.text === text ? parsed : null;
}

/**
 * Sets, changes or removes when the link expires and where it sends visitors afterwards. The date is typed in plain
 * words ("next friday at noon") or picked with the calendar button: a calendar popover on desktop, a picker in place
 * of the screen on mobile (the form stays mounted under it, so nothing typed is lost).
 */
export function LinkExpirationOptionForm({variant, dateInputId, urlInputId, savedExpiration, onSave, onRemove, onCancel}: LinkExpirationOptionFormProps) {
    const [savedDate] = useState(() => (savedExpiration ? new Date(savedExpiration.expiresTimestamp) : null));
    const [text, setText] = useState(() => (savedDate ? formatExpirationInput(savedDate) : ""));
    const [urlText, setUrlText] = useState(savedExpiration?.expirationUrl ?? "");
    const [urlError, setUrlError] = useState<string | null>(null);
    const [isUrlHelpOpen, setIsUrlHelpOpen] = useState(false);
    const [isPicking, setIsPicking] = useState(false);
    const parsed = useParsedExpirationText(text);

    const dateStatusId = `${dateInputId}-status`;
    const urlHintId = `${urlInputId}-hint`;
    const urlErrorId = `${urlInputId}-error`;
    const parsedDate = parsed?.date ?? null;
    const dateError = parsed ? getExpirationDateError(text, parsedDate, parsed.parsedAt, savedDate) : null;
    const isSaveDisabled = parsedDate === null || dateError !== null;

    useEffect(() => {
        focusElementById(dateInputId);
    }, [dateInputId]);

    useEffect(() => {
        if (variant === "screen") preloadExpirationMobilePicker();
    }, [variant]);

    const handlePick = (date: Date) => setText(formatExpirationInput(date));

    const handleUrlChange = (value: string) => {
        setUrlText(value);
        if (urlError) setUrlError(null);
    };

    const handleSave = () => {
        if (parsedDate === null || dateError !== null) return;
        const urlCheck = checkExpirationUrl(urlText);
        if (urlCheck.error !== null) {
            setUrlError(urlCheck.error);
            focusElementById(urlInputId);
            return;
        }
        onSave({expiresTimestamp: resolveExpiresTimestamp(parsedDate, savedExpiration), expirationUrl: urlCheck.url});
    };

    if (isPicking) {
        return <LazyExpirationMobilePicker date={parsedDate} onPick={handlePick} onClose={() => setIsPicking(false)}/>;
    }

    return (
        <LinkOptionForm
            title={LINK_EXPIRATION_COPY.TITLE}
            variant={variant}
            canRemove={savedExpiration !== null}
            screenRemoveLabel={LINK_EXPIRATION_COPY.REMOVE}
            isSaveDisabled={isSaveDisabled}
            onSave={handleSave}
            onRemove={onRemove}
            onCancel={onCancel}
        >
            <div className="grid gap-2">
                <label htmlFor={dateInputId} className="text-sm font-medium">{LINK_EXPIRATION_COPY.DATE_LABEL}</label>
                <div className="relative">
                    <Input
                        id={dateInputId}
                        value={text}
                        onChange={(event) => setText(event.target.value)}
                        placeholder={LINK_EXPIRATION_COPY.DATE_PLACEHOLDER}
                        autoComplete="off"
                        aria-invalid={dateError !== null}
                        aria-describedby={dateStatusId}
                        className="pr-11"
                    />
                    <div className="absolute right-1 top-1/2 z-10 -translate-y-1/2">
                        {variant === "popover" ? (
                            <ExpirationCalendarPicker date={parsedDate} onPick={handlePick}/>
                        ) : (
                            <Button
                                type="button"
                                variant="ghost"
                                size="icon-sm"
                                aria-label={LINK_EXPIRATION_COPY.PICK_DATE}
                                onClick={() => setIsPicking(true)}
                                className="text-muted-foreground hover:bg-primary/10 hover:text-primary"
                            >
                                <CalendarDays className="size-4"/>
                            </Button>
                        )}
                    </div>
                </div>
                <div id={dateStatusId} aria-live="polite">
                    {dateError ? (
                        <FieldError id={`${dateInputId}-error`} className="text-xs">{dateError}</FieldError>
                    ) : parsedDate ? (
                        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                            <Check aria-hidden className="size-3.5 shrink-0 text-success"/>
                            {formatFullDateTime(parsedDate)}
                        </p>
                    ) : null}
                </div>
            </div>
            <div className="grid gap-2">
                <span className="flex items-center gap-1.5">
                    <label htmlFor={urlInputId} className="text-sm font-medium">{LINK_EXPIRATION_COPY.URL_LABEL}</label>
                    <Tooltip open={isUrlHelpOpen} onOpenChange={setIsUrlHelpOpen}>
                        <TooltipTrigger asChild>
                            <button
                                type="button"
                                aria-label={LINK_EXPIRATION_COPY.URL_HELP_BUTTON}
                                onClick={() => setIsUrlHelpOpen(!isUrlHelpOpen)}
                                onBlur={() => setIsUrlHelpOpen(false)}
                                className={`inline-flex size-4 items-center justify-center rounded-full text-muted-foreground hover:text-foreground outline-none ${FOCUS_RING_CLASS}`}
                            >
                                <Info className="size-3.5"/>
                            </button>
                        </TooltipTrigger>
                        <TooltipContent
                            side="top"
                            sideOffset={8}
                            className={INFO_TOOLTIP_CONTENT_CLASS}
                            onPointerDownOutside={() => setIsUrlHelpOpen(false)}
                        >
                            {LINK_EXPIRATION_COPY.URL_HELP}
                            <TooltipPrimitive.Arrow className="fill-foreground" width={10} height={5}/>
                        </TooltipContent>
                    </Tooltip>
                </span>
                <Input
                    id={urlInputId}
                    type="url"
                    inputMode="url"
                    value={urlText}
                    onChange={(event) => handleUrlChange(event.target.value)}
                    placeholder={LINK_EXPIRATION_COPY.URL_PLACEHOLDER}
                    maxLength={LINK_EXPIRATION_URL_MAX_LENGTH}
                    autoComplete="off"
                    aria-invalid={urlError !== null}
                    aria-describedby={urlError ? urlErrorId : urlHintId}
                />
                {urlError ? (
                    <FieldError id={urlErrorId} className="text-xs">{urlError}</FieldError>
                ) : (
                    <p id={urlHintId} className="text-xs text-muted-foreground">{LINK_EXPIRATION_COPY.URL_HINT}</p>
                )}
            </div>
        </LinkOptionForm>
    );
}
