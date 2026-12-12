import {describe, expect, it} from "vitest";
import {LINK_EXPIRATION_COPY} from "@/lib/constants";
import {
    checkExpirationUrl,
    formatExpirationInput,
    getExpirationDateError,
    parseExpirationText,
    fromTwelveHourTime,
    getEarliestExpirationTime,
    resolveExpiresTimestamp,
    toTwelveHourTime,
} from "@/lib/link-expiration";

const NOW = new Date(2026, 10, 21, 12, 0);

describe("parseExpirationText", () => {
    it("reads plain words relative to now", async () => {
        expect(await parseExpirationText("tomorrow at 5pm", NOW)).toEqual(new Date(2026, 10, 22, 17, 0));
        expect(await parseExpirationText("in 2 hours", NOW)).toEqual(new Date(2026, 10, 21, 14, 0));
    });

    it("reads the examples the date box shows", async () => {
        expect(await parseExpirationText("in 1 hour", NOW)).toEqual(new Date(2026, 10, 21, 13, 0));
        expect(await parseExpirationText("next friday at noon", NOW)).toEqual(new Date(2026, 10, 27, 12, 0));
    });

    it("reads back the text written after a pick in the native picker", async () => {
        const picked = new Date(2027, 0, 5, 9, 30);

        expect(await parseExpirationText(formatExpirationInput(picked), NOW)).toEqual(picked);
    });

    it("gives null for blank text or text that names no date", async () => {
        expect(await parseExpirationText("   ", NOW)).toBeNull();
        expect(await parseExpirationText("whenever works", NOW)).toBeNull();
    });
});

describe("getExpirationDateError", () => {
    const past = new Date(2026, 0, 1, 17, 0, 30);

    it("says nothing about an empty box or a future date", () => {
        expect(getExpirationDateError("", null, NOW, null)).toBeNull();
        expect(getExpirationDateError("tomorrow", new Date(2026, 10, 22), NOW, null)).toBeNull();
    });

    it("refuses unreadable text and a date that is not ahead", () => {
        expect(getExpirationDateError("whenever", null, NOW, null)).toBe(LINK_EXPIRATION_COPY.DATE_UNREADABLE);
        expect(getExpirationDateError("now", NOW, NOW, null)).toBe(LINK_EXPIRATION_COPY.DATE_IN_PAST);
    });

    it("accepts the past expiry the link already has, to the minute", () => {
        expect(getExpirationDateError("jan 1", new Date(2026, 0, 1, 17, 0), NOW, past)).toBeNull();
        expect(getExpirationDateError("jan 1", new Date(2026, 0, 1, 17, 1), NOW, past)).toBe(LINK_EXPIRATION_COPY.DATE_IN_PAST);
    });
});

describe("resolveExpiresTimestamp", () => {
    const saved = {expiresTimestamp: "2026-01-01T17:00:30.123Z", expirationUrl: null};

    it("sends the saved instant unchanged while the box names its minute", () => {
        expect(resolveExpiresTimestamp(new Date("2026-01-01T17:00:00Z"), saved)).toBe(saved.expiresTimestamp);
    });

    it("sends the parsed date otherwise", () => {
        const date = new Date("2026-01-01T18:00:00Z");

        expect(resolveExpiresTimestamp(date, saved)).toBe(date.toISOString());
        expect(resolveExpiresTimestamp(date, null)).toBe(date.toISOString());
    });
});

describe("checkExpirationUrl", () => {
    it("treats a blank box as no expiration URL", () => {
        expect(checkExpirationUrl("  ")).toEqual({url: null, error: null});
    });

    it("prefixes a bare domain with https", () => {
        expect(checkExpirationUrl(" example.com/ended ")).toEqual({url: "https://example.com/ended", error: null});
    });

    it("refuses text that is not a URL", () => {
        expect(checkExpirationUrl("not a url")).toEqual({url: null, error: LINK_EXPIRATION_COPY.URL_INVALID});
    });
});

describe("getEarliestExpirationTime", () => {
    it("is the next whole minute today", () => {
        expect(getEarliestExpirationTime(new Date(2026, 10, 21), new Date(2026, 10, 21, 13, 30, 20))).toBe("13:31");
    });

    it("is the last minute of today late in the evening", () => {
        expect(getEarliestExpirationTime(new Date(2026, 10, 21), new Date(2026, 10, 21, 23, 59, 30))).toBe("23:59");
    });

    it("leaves every time open on a later day", () => {
        expect(getEarliestExpirationTime(new Date(2026, 10, 22), new Date(2026, 10, 21, 13, 30))).toBeNull();
    });
});

describe("toTwelveHourTime and fromTwelveHourTime", () => {
    it.each([
        ["00:05", {hour: 12, minute: 5, isPm: false}],
        ["09:30", {hour: 9, minute: 30, isPm: false}],
        ["12:00", {hour: 12, minute: 0, isPm: true}],
        ["23:59", {hour: 11, minute: 59, isPm: true}],
    ])("turns %s into a 12-hour clock and back", (time, twelveHour) => {
        expect(toTwelveHourTime(time)).toEqual(twelveHour);
        expect(fromTwelveHourTime(twelveHour)).toBe(time);
    });
});
