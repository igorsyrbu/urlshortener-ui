const LAYER_SELECTOR = '[data-slot="dialog-content"], [data-slot="popover-content"]';

const OPEN_LAYER_SELECTOR = [
    '[data-slot="dialog-content"][data-state="open"]',
    '[data-slot="popover-content"][data-state="open"]',
].join(", ");

/** The top layer as each outside click or focus found it, before any layer it reached was dismissed. */
const topLayerByEvent = new WeakMap<Event, Element | null>();

function findTopLayer(): Element | null {
    const openLayers = document.querySelectorAll(OPEN_LAYER_SELECTOR);
    return openLayers.length > 0 ? openLayers[openLayers.length - 1] : null;
}

/**
 * Whether a dialog or popover opened from `layer` (or after it) was still open when `originalEvent` (an outside
 * pointer down or focus) happened. A layer opened later mounts later in the document, inside its parent's portal or
 * after it, so the last open one is on top. Radix dismisses each layer synchronously, so the top layer is looked up
 * once per event, by the first layer to see it.
 */
function hasOpenLayerAbove(layer: Element, originalEvent: Event): boolean {
    if (!topLayerByEvent.has(originalEvent)) topLayerByEvent.set(originalEvent, findTopLayer());
    const topLayer = topLayerByEvent.get(originalEvent) ?? null;
    return topLayer !== null && topLayer !== layer;
}

/**
 * Focus that lands on a dialog or popover box itself was not moved there by the user, who can only reach the controls
 * in it: Radix puts it there when the focused element goes away, as when a popover opened from another one closes.
 */
function isFocusFallback(originalEvent: Event): boolean {
    return originalEvent.type === "focusin" && originalEvent.target instanceof Element
        && originalEvent.target.matches(LAYER_SELECTOR);
}

/**
 * Whether `layer` (a dialog or popover) must ignore this outside interaction instead of closing. One outside click
 * closes one layer, the top one: Radix dismisses every open layer an outside click misses.
 */
export function shouldIgnoreOutsideInteraction(layer: Element | null, originalEvent: Event): boolean {
    if (layer === null) return false;
    return hasOpenLayerAbove(layer, originalEvent) || isFocusFallback(originalEvent);
}
