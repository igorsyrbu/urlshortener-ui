"use client";

import type {FormEvent, ReactNode} from "react";
import {ArrowLeft} from "lucide-react";
import {Button} from "@/components/ui/button";
import {LINK_OPTION_COPY} from "@/lib/constants";

export type LinkOptionFormVariant = "popover" | "screen";

interface LinkOptionFormProps {
    title: string;
    /** `popover` on desktop (title row with Remove, Cancel and Save at the bottom), `screen` in the mobile drawer. */
    variant: LinkOptionFormVariant;
    /** The option is set, so it can be removed. */
    canRemove: boolean;
    /** The mobile screen's remove button names what it removes ("Remove password"); the popover's just says Remove. */
    screenRemoveLabel: string;
    isSaveDisabled?: boolean;
    onSave: () => void;
    onRemove: () => void;
    onCancel: () => void;
    children: ReactNode;
}

interface LinkOptionScreenHeaderProps {
    title: string;
    onBack: () => void;
}

/** The top of a mobile option screen: a back arrow and the centred title. */
export function LinkOptionScreenHeader({title, onBack}: LinkOptionScreenHeaderProps) {
    return (
        <div className="relative flex h-8 w-full items-center justify-center">
            <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={onBack}
                aria-label={LINK_OPTION_COPY.BACK}
                className="absolute left-0 size-8 text-muted-foreground hover:text-foreground"
            >
                <ArrowLeft className="size-4"/>
            </Button>
            <h2 className="text-lg font-semibold text-foreground">{title}</h2>
        </div>
    );
}

/**
 * The frame of one link option's editor. It is a form of its own so Enter saves the option, not the link; on desktop
 * it is rendered through a portal, so the submit event is stopped before React bubbles it to the link form.
 */
export function LinkOptionForm({title, variant, canRemove, screenRemoveLabel, isSaveDisabled = false, onSave, onRemove, onCancel, children}: LinkOptionFormProps) {
    const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        event.stopPropagation();
        onSave();
    };

    if (variant === "popover") {
        return (
            <form noValidate onSubmit={handleSubmit} className="grid gap-4">
                <div className="flex min-h-7 items-center justify-between gap-3">
                    <h3 className="text-base font-semibold">{title}</h3>
                    {canRemove ? (
                        <Button type="button" variant="ghost" size="sm" onClick={onRemove} className="-mr-2 text-muted-foreground">
                            {LINK_OPTION_COPY.REMOVE}
                        </Button>
                    ) : null}
                </div>
                {children}
                <div className="flex justify-end gap-2">
                    <Button type="button" variant="ghost" onClick={onCancel}>{LINK_OPTION_COPY.CANCEL}</Button>
                    <Button type="submit" disabled={isSaveDisabled}>{LINK_OPTION_COPY.SAVE}</Button>
                </div>
            </form>
        );
    }

    return (
        <form noValidate onSubmit={handleSubmit} className="grid gap-4">
            <LinkOptionScreenHeader title={title} onBack={onCancel}/>
            {children}
            <div className="grid gap-2 pt-2">
                <Button type="submit" disabled={isSaveDisabled} className="w-full">{LINK_OPTION_COPY.DONE}</Button>
                {canRemove ? (
                    <Button type="button" variant="ghost" onClick={onRemove} className="w-full text-destructive hover:text-destructive">
                        {screenRemoveLabel}
                    </Button>
                ) : null}
            </div>
        </form>
    );
}
