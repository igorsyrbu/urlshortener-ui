"use client";

import type {ComponentProps} from "react";
import type {LucideIcon} from "lucide-react";
import {FOCUS_RING_CLASS} from "@/lib/constants";
import {cn} from "@/lib/utils";

interface LinkOptionChipProps extends ComponentProps<"button"> {
    icon: LucideIcon;
    label: string;
    /** The option is set: only the icon takes the accent colour, the chip itself stays neutral. */
    isOn: boolean;
    /** Its editor is open next to it. */
    isOpen?: boolean;
    /** Put before the visible label in the accessible name, when the label alone does not name the option ("Protected"). */
    srLabelPrefix?: string;
}

/** A rounded button under the link form's fields that opens one option's editor (password, expiration). */
export function LinkOptionChip({icon: Icon, label, isOn, isOpen = false, srLabelPrefix, className, ...buttonProps}: LinkOptionChipProps) {
    return (
        <button
            type="button"
            {...buttonProps}
            aria-label={srLabelPrefix ? `${srLabelPrefix} ${label}` : undefined}
            className={cn(
                "inline-flex h-8 min-w-0 max-w-full shrink-0 items-center gap-1.5 rounded-full border-[0.5px] border-border bg-background px-3 text-sm font-medium text-foreground outline-none transition-colors",
                "hover:bg-accent disabled:pointer-events-none disabled:opacity-50",
                FOCUS_RING_CLASS,
                isOpen && "bg-accent",
                className,
            )}
        >
            <Icon aria-hidden className={cn("size-3.5 shrink-0", isOn ? "text-primary" : "text-muted-foreground")}/>
            <span className="truncate">{label}</span>
        </button>
    );
}
