"use client";

import * as React from "react"
import {Popover as PopoverPrimitive} from "radix-ui"
import {useComposedRefs} from "radix-ui/internal"

import {shouldIgnoreOutsideInteraction} from "@/lib/layers"
import {cn} from "@/lib/utils"

type InteractOutsideEvent = Parameters<NonNullable<React.ComponentProps<typeof PopoverPrimitive.Content>["onInteractOutside"]>>[0]

function Popover({
                     ...props
                 }: React.ComponentProps<typeof PopoverPrimitive.Root>) {
    return <PopoverPrimitive.Root data-slot="popover" {...props} />
}

function PopoverTrigger({
                            ...props
                        }: React.ComponentProps<typeof PopoverPrimitive.Trigger>) {
    return <PopoverPrimitive.Trigger data-slot="popover-trigger" {...props} />
}

function PopoverContent({
                            className,
                            align = "center",
                            sideOffset = 4,
                            portalled = true,
                            container,
                            ref,
                            onInteractOutside,
                            ...props
                        }: React.ComponentProps<typeof PopoverPrimitive.Content> & {
    portalled?: boolean;
    /** Where the portal mounts (default `document.body`); inside a modal dialog, its content keeps scrolling. */
    container?: HTMLElement | null;
}) {
    const contentRef = React.useRef<HTMLDivElement>(null);
    const composedRef = useComposedRefs(ref, contentRef);
    const handleInteractOutside = (event: InteractOutsideEvent) => {
        if (shouldIgnoreOutsideInteraction(contentRef.current, event.detail.originalEvent)) event.preventDefault();
        onInteractOutside?.(event);
    };
    const content = (
        <PopoverPrimitive.Content
            ref={composedRef}
            onInteractOutside={handleInteractOutside}
            data-slot="popover-content"
            align={align}
            sideOffset={sideOffset}
            className={cn(
                "bg-popover text-popover-foreground data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 z-50 w-72 origin-(--radix-popover-content-transform-origin) rounded-md border p-4 shadow-md outline-hidden",
                className
            )}
            {...props}
        />
    );
    return portalled ? (
        <PopoverPrimitive.Portal container={container}>{content}</PopoverPrimitive.Portal>
    ) : content;
}

function PopoverAnchor({
                           ...props
                       }: React.ComponentProps<typeof PopoverPrimitive.Anchor>) {
    return <PopoverPrimitive.Anchor data-slot="popover-anchor" {...props} />
}

const ARROW_WIDTH = 16;
const ARROW_HEIGHT = 8;

/**
 * The popover's pointer to its trigger: a square turned on its corner, half under the popover's edge, so its two outer
 * sides carry the border on (a fill-only arrow vanishes against a blurred backdrop). Radix turns it to face the trigger.
 * Give the popover a `sideOffset` of at least 10 to leave it room.
 */
function PopoverArrow() {
    return (
        <PopoverPrimitive.Arrow asChild width={ARROW_WIDTH} height={ARROW_HEIGHT}>
            <span data-slot="popover-arrow" className="relative block h-2 w-4">
                <span className="absolute top-0 left-1/2 block size-3 -translate-x-1/2 -translate-y-1/2 rotate-45 border-r border-b border-border bg-popover"/>
            </span>
        </PopoverPrimitive.Arrow>
    )
}

export {Popover, PopoverTrigger, PopoverContent, PopoverAnchor, PopoverArrow}
