"use client";

import {useEffect, useId, useRef, type ReactNode} from "react";
import {ChevronDown, ChevronLeft, ChevronRight} from "lucide-react";
import {IosWheelPicker, type WheelPickerItem} from "@/components/ui/ios-wheel-picker";
import {ICON_BUTTON_LABELS} from "@/lib/constants";
import {cn} from "@/lib/utils";

const MONTHS = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
];

const WEEKDAYS = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];

const MONTHS_IN_YEAR = 12;
/** How long a value outside the allowed ones stays on a wheel before it springs back. */
export const WHEEL_BOUNCE_DELAY_MS = 200;

const MONTH_ITEMS: WheelPickerItem[] = MONTHS.map((label) => ({label}));

/** The `Calendar` props that make it this picker's grid: no caption or arrows of its own, upper-case weekdays. */
export const MOBILE_CALENDAR_FORMATTERS = {
    formatWeekdayName: (date: Date) => WEEKDAYS[date.getDay()],
};

export const MOBILE_CALENDAR_CLASS_NAMES = {
    month_caption: "hidden",
    nav: "hidden",
    root: "w-full",
    today: "text-foreground data-[selected=true]:rounded-none",
};

/** Room for the month row and a six-week grid, so the picker keeps its height from month to month. */
export const MOBILE_CALENDAR_HEIGHT_CLASS = "h-105";

interface MobileWheelPanelProps {
    id?: string;
    /** The wheels, side by side; each in a fixed-width box. */
    children: ReactNode;
}

/** Wheels in the picker's area, with the band that marks the picked row and fading ends. */
export function MobileWheelPanel({id, children}: MobileWheelPanelProps) {
    return (
        <div id={id} className="ios-wheel-picker__fade relative px-4 flex-1 flex items-center justify-center" data-vaul-no-drag>
            <div className="absolute inset-x-4 top-1/2 -translate-y-1/2 h-10 rounded-xl bg-muted/50 pointer-events-none"/>
            <div className="flex items-center justify-center gap-2">{children}</div>
        </div>
    );
}

function toMonthNumber(month: Date): number {
    return month.getFullYear() * MONTHS_IN_YEAR + month.getMonth();
}

function clampMonth(month: Date, firstMonth: Date, lastMonth: Date): Date {
    if (toMonthNumber(month) < toMonthNumber(firstMonth)) return firstMonth;
    if (toMonthNumber(month) > toMonthNumber(lastMonth)) return lastMonth;
    return month;
}

function getYears(firstMonth: Date, lastMonth: Date): number[] {
    const firstYear = firstMonth.getFullYear();
    return Array.from({length: lastMonth.getFullYear() - firstYear + 1}, (_, index) => firstYear + index);
}

interface MobileMonthCalendarProps {
    /** The first day of the month on show. */
    month: Date;
    onMonthChange: (month: Date) => void;
    /** The first day of the earliest and the latest month that can be shown. */
    firstMonth: Date;
    lastMonth: Date;
    /** The month and year wheels are up in place of the calendar. */
    isWheelOpen: boolean;
    onWheelOpenChange: (isOpen: boolean) => void;
    /** The calendar grid for `month`, a `Calendar` with the `MOBILE_CALENDAR_*` props. */
    children: ReactNode;
    /** Shown in place of the calendar, such as a time wheel; the month row stays, without its arrows. */
    panel?: ReactNode;
    className?: string;
}

/**
 * The phone's month calendar, in the style of iOS: the month row ("November 2026 ›") opens month and year wheels in
 * place of the grid, and arrows step a month at a time. Months outside `firstMonth`–`lastMonth` cannot be reached by
 * the arrows; spun to on the wheels, they spring back. It fills the height its parent gives it.
 */
export function MobileMonthCalendar({
                                        month,
                                        onMonthChange,
                                        firstMonth,
                                        lastMonth,
                                        isWheelOpen,
                                        onWheelOpenChange,
                                        children,
                                        panel,
                                        className,
                                    }: MobileMonthCalendarProps) {
    const wheelPickerId = useId();
    const bounceTimeoutRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    const years = getYears(firstMonth, lastMonth);
    const yearIndex = years.indexOf(month.getFullYear());
    const headerLabel = `${MONTHS[month.getMonth()]} ${month.getFullYear()}`;
    const isPrevDisabled = toMonthNumber(month) <= toMonthNumber(firstMonth);
    const isNextDisabled = toMonthNumber(month) >= toMonthNumber(lastMonth);
    const hasPanel = panel !== undefined;

    useEffect(() => {
        return () => {
            clearTimeout(bounceTimeoutRef.current);
        };
    }, []);

    const showMonth = (next: Date) => {
        clearTimeout(bounceTimeoutRef.current);
        onMonthChange(next);
        const allowed = clampMonth(next, firstMonth, lastMonth);
        if (allowed !== next) {
            bounceTimeoutRef.current = setTimeout(() => onMonthChange(allowed), WHEEL_BOUNCE_DELAY_MS);
        }
    };

    const handleMonthWheelChange = (index: number) => {
        if (index !== month.getMonth()) showMonth(new Date(month.getFullYear(), index, 1));
    };

    const handleYearWheelChange = (index: number) => {
        const year = years[index];
        if (year !== undefined && year !== month.getFullYear()) showMonth(new Date(year, month.getMonth(), 1));
    };

    const stepMonth = (step: number) => {
        onMonthChange(new Date(month.getFullYear(), month.getMonth() + step, 1));
    };

    const yearItems: WheelPickerItem[] = years.map((year) => ({label: String(year)}));

    return (
        <div className={cn("relative flex flex-col", className)}>
            <div className="pl-9 pr-7 mt-4 flex items-center justify-between shrink-0">
                <span className="sr-only" aria-live="polite">{headerLabel}</span>
                <button
                    type="button"
                    onClick={() => onWheelOpenChange(!isWheelOpen)}
                    aria-expanded={isWheelOpen}
                    aria-controls={wheelPickerId}
                    className={cn("flex items-center gap-1 font-semibold text-sm antialiased", isWheelOpen ? "text-primary" : "text-foreground")}
                >
                    {headerLabel}
                    <span className="relative w-4 h-4">
                        <ChevronRight
                            className={cn("size-4 absolute inset-0 transition-opacity text-primary", isWheelOpen ? "opacity-0" : "opacity-100")}/>
                        <ChevronDown
                            className={cn("size-4 absolute inset-0 transition-opacity text-primary", isWheelOpen ? "opacity-100" : "opacity-0")}/>
                    </span>
                </button>
                <div className={cn("flex items-center gap-1", (isWheelOpen || hasPanel) && "invisible")}>
                    <button
                        type="button"
                        onClick={() => stepMonth(-1)}
                        aria-label={ICON_BUTTON_LABELS.PREVIOUS_MONTH}
                        disabled={isPrevDisabled}
                        aria-disabled={isPrevDisabled}
                        className="p-1 text-primary hover:text-primary/80 transition-colors disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:text-primary"
                    >
                        <ChevronLeft className="size-4"/>
                    </button>
                    <button
                        type="button"
                        onClick={() => stepMonth(1)}
                        aria-label={ICON_BUTTON_LABELS.NEXT_MONTH}
                        disabled={isNextDisabled}
                        aria-disabled={isNextDisabled}
                        className="p-1 text-primary hover:text-primary/80 transition-colors disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:text-primary"
                    >
                        <ChevronRight className="size-4"/>
                    </button>
                </div>
            </div>
            <div className="relative mt-1 flex-1">
                <div className={cn("absolute inset-0 flex flex-col", (isWheelOpen || hasPanel) && "hidden")}>
                    <div className="px-4 flex-1">{children}</div>
                </div>
                <div
                    id={wheelPickerId}
                    className={cn("absolute inset-0 flex flex-col", !isWheelOpen && "invisible pointer-events-none")}>
                    <MobileWheelPanel>
                        <div className="flex-none w-34">
                            <IosWheelPicker
                                ariaLabel="Month"
                                items={MONTH_ITEMS}
                                selectedIndex={month.getMonth()}
                                onChange={handleMonthWheelChange}
                                perspective="left"
                                loop
                            />
                        </div>
                        <div className="flex-none w-30">
                            <IosWheelPicker
                                ariaLabel="Year"
                                items={yearItems}
                                selectedIndex={yearIndex >= 0 ? yearIndex : 0}
                                onChange={handleYearWheelChange}
                                perspective="right"
                            />
                        </div>
                    </MobileWheelPanel>
                </div>
                {hasPanel && !isWheelOpen ? <div className="absolute inset-0 flex flex-col">{panel}</div> : null}
            </div>
        </div>
    );
}
