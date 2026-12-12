"use client";

import {useEffect, useId, useRef, useState} from "react";
import {LinkOptionScreenHeader} from "@/components/links/LinkOptionForm";
import {Button} from "@/components/ui/button";
import {Calendar} from "@/components/ui/calendar";
import {IosWheelPicker, type WheelPickerItem} from "@/components/ui/ios-wheel-picker";
import {
    MOBILE_CALENDAR_CLASS_NAMES,
    MOBILE_CALENDAR_FORMATTERS,
    MOBILE_CALENDAR_HEIGHT_CLASS,
    MobileMonthCalendar,
    MobileWheelPanel,
    WHEEL_BOUNCE_DELAY_MS,
} from "@/components/ui/mobile-month-calendar";
import {LINK_EXPIRATION_COPY, LINK_EXPIRATION_PICKER_YEARS, LINK_OPTION_COPY} from "@/lib/constants";
import {getTodayAtMidnight} from "@/lib/date-utils";
import {formatTimeOfDay} from "@/lib/format";
import {
    combineDayAndTime,
    DEFAULT_EXPIRATION_TIME,
    fromTwelveHourTime,
    getEarliestExpirationTime,
    toTimeValue,
    toTwelveHourTime,
} from "@/lib/link-expiration";
import {cn} from "@/lib/utils";

interface ExpirationMobilePickerProps {
    /** The date the text box reads now, if any. */
    date: Date | null;
    onPick: (date: Date) => void;
    /** Back to the expiration screen, after Done or without a pick. */
    onClose: () => void;
}

type PickerView = "calendar" | "months" | "time";

const HOURS_ON_CLOCK = 12;
const MINUTES_IN_HOUR = 60;

const HOUR_ITEMS: WheelPickerItem[] = Array.from({length: HOURS_ON_CLOCK}, (_, index) => ({label: String(index + 1)}));
const MINUTE_ITEMS: WheelPickerItem[] = Array.from({length: MINUTES_IN_HOUR}, (_, index) => ({label: String(index).padStart(2, "0")}));
const PERIOD_ITEMS: WheelPickerItem[] = [{label: "AM"}, {label: "PM"}];

function toFirstOfMonth(date: Date): Date {
    return new Date(date.getFullYear(), date.getMonth(), 1);
}

/**
 * Mobile: the expiration screen's date and time picker, the analytics period drawer's calendar in single-day mode,
 * from this month to `LINK_EXPIRATION_PICKER_YEARS` years ahead, with no day before today. The time row opens hour,
 * minute and AM/PM wheels in place of the calendar; on today, a time already past springs back to the next minute, as
 * a month before this one does on the month wheel. Done writes the pick into the date box; the back arrow drops it.
 */
export function ExpirationMobilePicker({date, onPick, onClose}: ExpirationMobilePickerProps) {
    const timePanelId = useId();
    const [today] = useState(() => getTodayAtMidnight());
    const [day, setDay] = useState<Date | null>(() => (date !== null && date >= today ? date : null));
    const [time, setTime] = useState(() => {
        const opening = date !== null ? toTimeValue(date) : DEFAULT_EXPIRATION_TIME;
        const earliest = day === null ? null : getEarliestExpirationTime(day, new Date());
        return earliest !== null && opening < earliest ? earliest : opening;
    });
    const [month, setMonth] = useState(() => toFirstOfMonth(day ?? today));
    const [view, setView] = useState<PickerView>("calendar");
    const bounceTimeoutRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    const firstMonth = toFirstOfMonth(today);
    const lastMonth = new Date(today.getFullYear() + LINK_EXPIRATION_PICKER_YEARS, 11, 1);
    const twelveHourTime = toTwelveHourTime(time);
    const isTimeOpen = view === "time";

    useEffect(() => {
        return () => {
            clearTimeout(bounceTimeoutRef.current);
        };
    }, []);

    const handleDaySelect = (picked: Date | undefined) => {
        if (!picked) return;
        setDay(picked);
        const earliest = getEarliestExpirationTime(picked, new Date());
        if (earliest !== null && time < earliest) setTime(earliest);
    };

    // "HH:mm" strings compare in time order.
    const changeTime = (next: string) => {
        clearTimeout(bounceTimeoutRef.current);
        setTime(next);
        const earliest = day === null ? null : getEarliestExpirationTime(day, new Date());
        if (earliest !== null && next < earliest) {
            bounceTimeoutRef.current = setTimeout(() => setTime(earliest), WHEEL_BOUNCE_DELAY_MS);
        }
    };

    const handleDone = () => {
        if (day === null) return;
        onPick(combineDayAndTime(day, time));
        onClose();
    };

    const timePanel = (
        <MobileWheelPanel id={timePanelId}>
            <div className="flex-none w-20">
                <IosWheelPicker
                    ariaLabel={LINK_EXPIRATION_COPY.HOUR_LABEL}
                    items={HOUR_ITEMS}
                    selectedIndex={twelveHourTime.hour - 1}
                    onChange={(index) => changeTime(fromTwelveHourTime({...twelveHourTime, hour: index + 1}))}
                    perspective="left"
                    loop
                />
            </div>
            <div className="flex-none w-20">
                <IosWheelPicker
                    ariaLabel={LINK_EXPIRATION_COPY.MINUTE_LABEL}
                    items={MINUTE_ITEMS}
                    selectedIndex={twelveHourTime.minute}
                    onChange={(index) => changeTime(fromTwelveHourTime({...twelveHourTime, minute: index}))}
                    perspective="right"
                    loop
                />
            </div>
            <div className="flex-none w-20">
                <IosWheelPicker
                    ariaLabel={LINK_EXPIRATION_COPY.PERIOD_LABEL}
                    items={PERIOD_ITEMS}
                    selectedIndex={twelveHourTime.isPm ? 1 : 0}
                    onChange={(index) => changeTime(fromTwelveHourTime({...twelveHourTime, isPm: index === 1}))}
                    perspective="right"
                />
            </div>
        </MobileWheelPanel>
    );

    return (
        <div className="grid gap-4">
            <LinkOptionScreenHeader title={LINK_EXPIRATION_COPY.PICK_DATE} onBack={onClose}/>
            <MobileMonthCalendar
                month={month}
                onMonthChange={setMonth}
                firstMonth={firstMonth}
                lastMonth={lastMonth}
                isWheelOpen={view === "months"}
                onWheelOpenChange={(isOpen) => setView(isOpen ? "months" : "calendar")}
                panel={isTimeOpen ? timePanel : undefined}
                className={cn("-mx-6 -mt-4", MOBILE_CALENDAR_HEIGHT_CLASS)}
            >
                <Calendar
                    mode="single"
                    selected={day ?? undefined}
                    onSelect={handleDaySelect}
                    month={month}
                    onMonthChange={setMonth}
                    disabled={{before: today}}
                    numberOfMonths={1}
                    showOutsideDays={false}
                    disableNavigation
                    weekStartsOn={1}
                    formatters={MOBILE_CALENDAR_FORMATTERS}
                    classNames={MOBILE_CALENDAR_CLASS_NAMES}
                    className="w-full"
                />
            </MobileMonthCalendar>
            <div className="flex items-center justify-between">
                <span className="text-sm font-medium">{LINK_EXPIRATION_COPY.TIME_LABEL}</span>
                <button
                    type="button"
                    onClick={() => setView(isTimeOpen ? "calendar" : "time")}
                    aria-expanded={isTimeOpen}
                    aria-controls={timePanelId}
                    aria-label={`${LINK_EXPIRATION_COPY.TIME_LABEL} ${formatTimeOfDay(combineDayAndTime(today, time))}`}
                    className={cn(
                        "rounded-lg bg-muted px-3 py-1.5 text-sm font-medium tabular-nums transition-colors",
                        isTimeOpen ? "text-primary" : "text-foreground",
                    )}
                >
                    {formatTimeOfDay(combineDayAndTime(today, time))}
                </button>
            </div>
            <Button type="button" disabled={day === null} onClick={handleDone} className="w-full">
                {LINK_OPTION_COPY.DONE}
            </Button>
        </div>
    );
}
