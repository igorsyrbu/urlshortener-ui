"use client";

import dynamic from "next/dynamic";

function loadExpirationMobilePicker() {
    return import("@/components/links/ExpirationMobilePicker").then((pickerModule) => pickerModule.ExpirationMobilePicker);
}

/** Starts the picker download (calendar and wheels) when the expiration screen opens, before its button is tapped. */
export function preloadExpirationMobilePicker(): void {
    void loadExpirationMobilePicker();
}

export const LazyExpirationMobilePicker = dynamic(loadExpirationMobilePicker, {
    ssr: false,
    // The picker's measured height, so the drawer does not jump when the chunk arrives.
    loading: () => <div className="h-138" aria-hidden="true"/>,
});
