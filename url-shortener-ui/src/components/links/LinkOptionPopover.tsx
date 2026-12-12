"use client";

import type {ReactElement, ReactNode} from "react";
import {Popover, PopoverArrow, PopoverContent, PopoverTrigger} from "@/components/ui/popover";
import {useDialogPortalContainer} from "@/lib/hooks/useDialogPortalContainer";
import {cn} from "@/lib/utils";

interface LinkOptionPopoverProps {
    isOpen: boolean;
    onOpenChange: (isOpen: boolean) => void;
    /** The option's chip; it opens and closes the popover and stays sharp above the blur. */
    trigger: ReactElement;
    children: ReactNode;
}

/**
 * Desktop: an option's editor in a popover above its chip. While it is open everything behind it is blurred, the
 * dialog's own edge too, all but the chip it belongs to. The blur is `fixed` in the dialog box, whose `translate` makes
 * it the containing block, so it reaches past the box's edges by `100vmax` to cover the whole page.
 */
export function LinkOptionPopover({isOpen, onOpenChange, trigger, children}: LinkOptionPopoverProps) {
    // Mounted in the dialog box, not in the link form, which would nest the option's form in the link's.
    const {attach: attachPortal, container: portalContainer} = useDialogPortalContainer();

    return (
        <Popover open={isOpen} onOpenChange={onOpenChange}>
            {isOpen ? (
                <div
                    aria-hidden
                    className="fixed -inset-[100vmax] z-10 bg-background/30 backdrop-blur-sm animate-in fade-in-0 duration-200"
                />
            ) : null}
            <span ref={attachPortal} className={cn("relative inline-flex min-w-0", isOpen && "z-20")}>
                <PopoverTrigger asChild>{trigger}</PopoverTrigger>
            </span>
            <PopoverContent
                side="top"
                align="start"
                sideOffset={10}
                collisionPadding={16}
                container={portalContainer}
                className="w-88 rounded-xl p-5 shadow-lg"
                onOpenAutoFocus={(event) => event.preventDefault()}
            >
                {children}
                <PopoverArrow/>
            </PopoverContent>
        </Popover>
    );
}
