import {LINK_EXPIRATION_COPY, LINK_EXPIRATION_URL_MAX_LENGTH} from "@/lib/constants";
import type {LinkExpiration} from "@/lib/types";
import {isValidUrl, normalizeUrl} from "@/lib/url-utils";

type NaturalDateParser = (text: string, reference: Date) => Date | null;

let parserPromise: Promise<NaturalDateParser> | null = null;

/** The parser is only needed once someone sets an expiration, so it stays out of the links page's first load. */
function loadNaturalDateParser(): Promise<NaturalDateParser> {
    parserPromise ??= import("chrono-node/en").then((chrono) =>
        (text: string, reference: Date) => chrono.parseDate(text, reference, {forwardDate: true}));
    return parserPromise;
}

/** Reads "in 1 hour", "next friday at noon" or "Nov 22, 2026, 5:00 PM"; `null` when the text names no date. */
export async function parseExpirationText(text: string, now: Date): Promise<Date | null> {
    const trimmed = text.trim();
    if (!trimmed) return null;
    const parse = await loadNaturalDateParser();
    return parse(trimmed, now);
}

const INPUT_LOCALE = "en-US";
const INPUT_OPTIONS: Intl.DateTimeFormatOptions = {month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit"};

/**
 * The date written back into the text box (after a pick in the native picker or when an expiration is edited). It is
 * English on purpose, unlike the dates in `format.ts`: the English parser must read it again.
 */
export function formatExpirationInput(date: Date): string {
    return date.toLocaleString(INPUT_LOCALE, INPUT_OPTIONS);
}

function padTwoDigits(value: number): string {
    return String(value).padStart(2, "0");
}

/** The time a picked day gets until one is chosen: noon, like the date parser's default for a bare day ("dec 1"). */
export const DEFAULT_EXPIRATION_TIME = "12:00";

/** `HH:mm` in local time, the time pickers' value format. */
export function toTimeValue(date: Date): string {
    return `${padTwoDigits(date.getHours())}:${padTwoDigits(date.getMinutes())}`;
}

const HOURS_IN_HALF_DAY = 12;

/** An `HH:mm` time as a 12-hour clock shows it: hour 1–12, minute, and whether it is after noon. */
export interface TwelveHourTime {
    hour: number;
    minute: number;
    isPm: boolean;
}

export function toTwelveHourTime(time: string): TwelveHourTime {
    const [hours, minutes] = time.split(":").map(Number);
    return {hour: hours % HOURS_IN_HALF_DAY || HOURS_IN_HALF_DAY, minute: minutes, isPm: hours >= HOURS_IN_HALF_DAY};
}

export function fromTwelveHourTime({hour, minute, isPm}: TwelveHourTime): string {
    const hours = (hour % HOURS_IN_HALF_DAY) + (isPm ? HOURS_IN_HALF_DAY : 0);
    return `${padTwoDigits(hours)}:${padTwoDigits(minute)}`;
}

const MINUTE_MS = 60_000;

/**
 * The earliest `HH:mm` time an expiry on `day` may have, the next whole minute after `now`, when `day` is today;
 * `null` for a later day, where any time is ahead. Late in the evening it is "23:59", the last minute today has.
 */
export function getEarliestExpirationTime(day: Date, now: Date): string | null {
    const isToday = day.getFullYear() === now.getFullYear() && day.getMonth() === now.getMonth() && day.getDate() === now.getDate();
    if (!isToday) return null;
    const nextMinute = new Date(Math.floor(now.getTime() / MINUTE_MS) * MINUTE_MS + MINUTE_MS);
    return nextMinute.getDate() === now.getDate() ? toTimeValue(nextMinute) : "23:59";
}

/** The calendar day `day` at the `HH:mm` time `time`, in local time. */
export function combineDayAndTime(day: Date, time: string): Date {
    const [hours, minutes] = time.split(":").map(Number);
    return new Date(day.getFullYear(), day.getMonth(), day.getDate(), hours, minutes);
}

/** The text box shows minutes only, so a date read back from it matches the saved one to the minute. */
function isSameMinute(first: Date, second: Date): boolean {
    return Math.floor(first.getTime() / MINUTE_MS) === Math.floor(second.getTime() / MINUTE_MS);
}

/**
 * Why the parsed date cannot be saved, or `null` when it can. A link may keep an expiry that has already passed
 * (`keptDate`, the one it was opened with), as the backend accepts an unchanged one; any other date must be ahead.
 */
export function getExpirationDateError(text: string, date: Date | null, now: Date, keptDate: Date | null): string | null {
    if (!text.trim()) return null;
    if (date === null) return LINK_EXPIRATION_COPY.DATE_UNREADABLE;
    const isKept = keptDate !== null && isSameMinute(keptDate, date);
    return isKept || date.getTime() > now.getTime() ? null : LINK_EXPIRATION_COPY.DATE_IN_PAST;
}

export type ExpirationUrlCheck = {url: string | null; error: null} | {url: null; error: string};

/** A blank box means "show the expired page"; anything else must be an http(s) URL, a bare domain gets `https://`. */
export function checkExpirationUrl(text: string): ExpirationUrlCheck {
    const trimmed = text.trim();
    if (!trimmed) return {url: null, error: null};
    const normalized = normalizeUrl(trimmed);
    if (!isValidUrl(normalized) || normalized.length > LINK_EXPIRATION_URL_MAX_LENGTH) {
        return {url: null, error: LINK_EXPIRATION_COPY.URL_INVALID};
    }
    return {url: normalized, error: null};
}

/**
 * The instant to send: the saved one, unchanged to the millisecond, when the box still names its minute (the backend
 * only accepts a past expiry it already has), otherwise the parsed date.
 */
export function resolveExpiresTimestamp(date: Date, saved: LinkExpiration | null): string {
    if (saved !== null && isSameMinute(new Date(saved.expiresTimestamp), date)) return saved.expiresTimestamp;
    return date.toISOString();
}
