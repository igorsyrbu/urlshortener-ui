import {useState} from "react";

const DIALOG_CONTENT_SELECTOR = '[data-slot="dialog-content"]';

/**
 * The dialog box an element sits in, as a portal container for a popover opened from it. A modal dialog locks wheel
 * and touch scrolling outside itself, so a popover portalled to `document.body` cannot scroll its lists; mounted in
 * the dialog it can. Outside a dialog the container is `null`, which portals to `document.body` as usual.
 *
 * Pass `attach` as the `ref` of an element next to the popover's trigger and pass `container` to `PopoverContent`.
 */
export function useDialogPortalContainer(): {attach: (node: HTMLElement | null) => void; container: HTMLElement | null} {
    const [container, setContainer] = useState<HTMLElement | null>(null);
    const attach = (node: HTMLElement | null) => {
        setContainer(node?.closest<HTMLElement>(DIALOG_CONTENT_SELECTOR) ?? null);
    };
    return {attach, container};
}
