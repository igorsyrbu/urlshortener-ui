import {afterEach, describe, expect, it} from "vitest";
import {shouldIgnoreOutsideInteraction} from "@/lib/layers";

function addLayer(slot: "dialog-content" | "popover-content", parent: Element = document.body): HTMLElement {
    const layer = document.createElement("div");
    layer.dataset.slot = slot;
    layer.dataset.state = "open";
    parent.appendChild(layer);
    return layer;
}

describe("shouldIgnoreOutsideInteraction", () => {
    afterEach(() => {
        document.body.innerHTML = "";
    });

    it("lets only the layer opened last close on an outside click", () => {
        const dialog = addLayer("dialog-content");
        const option = addLayer("popover-content", dialog);
        const calendar = addLayer("popover-content", dialog);
        const click = new Event("pointerdown");

        expect(shouldIgnoreOutsideInteraction(dialog, click)).toBe(true);
        expect(shouldIgnoreOutsideInteraction(option, click)).toBe(true);
        expect(shouldIgnoreOutsideInteraction(calendar, click)).toBe(false);
    });

    it("judges every layer by the layers open when the click happened, though the top one closes first", () => {
        const dialog = addLayer("dialog-content");
        const option = addLayer("popover-content", dialog);
        const calendar = addLayer("popover-content", dialog);
        const click = new Event("pointerdown");

        expect(shouldIgnoreOutsideInteraction(calendar, click)).toBe(false);
        calendar.dataset.state = "closed";

        expect(shouldIgnoreOutsideInteraction(option, click)).toBe(true);
    });

    it("counts a popover that is not portalled, inside the one it opened from, as above it", () => {
        const calendar = addLayer("popover-content");
        const timePicker = addLayer("popover-content", calendar);
        const click = new Event("pointerdown");

        expect(shouldIgnoreOutsideInteraction(calendar, click)).toBe(true);
        expect(shouldIgnoreOutsideInteraction(timePicker, click)).toBe(false);
    });

    it("ignores focus that falls back onto a layer's box when a popover above it closes", () => {
        const dialog = addLayer("dialog-content");
        const calendar = addLayer("popover-content", dialog);
        const fallback = new Event("focusin");
        Object.defineProperty(fallback, "target", {value: dialog});

        expect(shouldIgnoreOutsideInteraction(calendar, fallback)).toBe(true);
    });

    it("closes on focus the user moves to a control outside", () => {
        const dialog = addLayer("dialog-content");
        const button = document.createElement("button");
        dialog.appendChild(button);
        const calendar = addLayer("popover-content", dialog);
        const focus = new Event("focusin");
        Object.defineProperty(focus, "target", {value: button});

        expect(shouldIgnoreOutsideInteraction(calendar, focus)).toBe(false);
    });
});
