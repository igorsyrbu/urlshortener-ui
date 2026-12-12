/*
 * Every number and date shown in the UI is formatted here. Numbers and dates follow the browser's locale; country
 * names stay English to match the rest of the English UI.
 */
const BROWSER_LOCALE = undefined;
const REGION_NAME_LOCALE = "en";

const numberFormat = new Intl.NumberFormat(BROWSER_LOCALE);
// Date formatters are not cached: an Intl.DateTimeFormat keeps the time zone it was created in, so a cached one shows
// the wrong day after the zone changes (a travelling laptop). toLocaleDateString reads the current zone on each call.
const SHORT_DATE_OPTIONS: Intl.DateTimeFormatOptions = {month: "short", day: "numeric"};
const FULL_DATE_OPTIONS: Intl.DateTimeFormatOptions = {year: "numeric", month: "short", day: "numeric"};
const TIME_OPTIONS: Intl.DateTimeFormatOptions = {hour: "numeric", minute: "2-digit"};
const regionNames = new Intl.DisplayNames([REGION_NAME_LOCALE], {type: "region"});

/** `12345` -> `12,345` (in en-US). */
export function formatNumber(value: number): string {
    return numberFormat.format(value);
}

/** Day and short month, e.g. `Mar 15`. */
export function formatShortDate(date: Date): string {
    return date.toLocaleDateString(BROWSER_LOCALE, SHORT_DATE_OPTIONS);
}

/** Day, short month and year, e.g. `Mar 15, 2027`. */
export function formatFullDate(date: Date): string {
    return date.toLocaleDateString(BROWSER_LOCALE, FULL_DATE_OPTIONS);
}

/** Short month, day and time, with the year only when it differs from `now`'s, e.g. `Nov 22, 5:00 PM`. */
export function formatShortDateTime(date: Date, now: Date): string {
    const year = date.getFullYear() === now.getFullYear() ? undefined : "numeric";
    return date.toLocaleString(BROWSER_LOCALE, {...SHORT_DATE_OPTIONS, year, ...TIME_OPTIONS});
}

/** Weekday, full date and time, e.g. `Sun, Nov 22, 2026, 5:00 PM`. */
/** The time of day alone, such as "5:05 PM". */
export function formatTimeOfDay(date: Date): string {
    return date.toLocaleTimeString(BROWSER_LOCALE, TIME_OPTIONS);
}

export function formatFullDateTime(date: Date): string {
    return date.toLocaleString(BROWSER_LOCALE, {weekday: "short", ...FULL_DATE_OPTIONS, ...TIME_OPTIONS});
}

/** The English name of an ISO 3166 region code, or the code itself when it is not a valid region. */
export function formatRegionName(regionCode: string): string {
    try {
        return regionNames.of(regionCode) || regionCode;
    } catch {
        return regionCode;
    }
}
