"use client";

import {useState, useCallback} from "react";
import {DateRange} from "react-day-picker";
import {
    Drawer,
    DrawerContent,
    DrawerHeader,
    DrawerTitle,
    DrawerDescription,
} from "@/components/ui/drawer";
import {Calendar} from "@/components/ui/calendar";
import {
    MOBILE_CALENDAR_CLASS_NAMES,
    MOBILE_CALENDAR_FORMATTERS,
    MOBILE_CALENDAR_HEIGHT_CLASS,
    MobileMonthCalendar,
} from "@/components/ui/mobile-month-calendar";
import {FIRST_ANALYTICS_YEAR} from "@/lib/constants";
import {getTodayAtMidnight} from "@/lib/date-utils";
import {useOnValueChange} from "@/lib/hooks/useOnValueChange";

interface DateRangeDrawerProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    onDateRangeSelect: (range: DateRange) => void;
    initialRange?: DateRange;
    period: string;
}

function getDefaultRange(period: string): DateRange {
    const today = getTodayAtMidnight();
    if (period === "custom") {
        const from = new Date(today);
        from.setDate(from.getDate() - 6);
        return {from, to: today};
    }
    const match = period.match(/\d+/);
    const days = match ? parseInt(match[0], 10) : 7;
    const from = new Date(today);
    from.setDate(from.getDate() - days + 1);
    return {from, to: today};
}

interface OpeningView {
    range: DateRange;
    /** The first day of the month on show. */
    month: Date;
}

/** What the drawer shows when it opens: the current custom range (or the period's range) and its end month. */
function getOpeningView(initialRange: DateRange | undefined, period: DateRangeDrawerProps["period"]): OpeningView {
    const range = initialRange ?? getDefaultRange(period);
    const reference = range.to ?? new Date();
    return {range, month: new Date(reference.getFullYear(), reference.getMonth(), 1)};
}

const FIRST_ANALYTICS_MONTH = new Date(FIRST_ANALYTICS_YEAR, 0, 1);

export function DateRangeDrawer({
                                    open,
                                    onOpenChange,
                                    onDateRangeSelect,
                                    initialRange,
                                    period,
                                }: DateRangeDrawerProps) {
    const [selectedRange, setSelectedRange] = useState<DateRange | undefined>(() => getOpeningView(initialRange, period).range);
    const [displayMonth, setDisplayMonth] = useState(() => getOpeningView(initialRange, period).month);
    const [showWheelPicker, setShowWheelPicker] = useState(false);
    const today = getTodayAtMidnight();
    const currentMonth = new Date(today.getFullYear(), today.getMonth(), 1);
    const lastMonth = currentMonth < FIRST_ANALYTICS_MONTH ? FIRST_ANALYTICS_MONTH : currentMonth;

    useOnValueChange(open, (isOpen) => {
        if (!isOpen) return;
        const view = getOpeningView(initialRange, period);
        setShowWheelPicker(false);
        setSelectedRange(view.range);
        setDisplayMonth(view.month);
    });

    const handleOpenChange = useCallback(
        (nextOpen: boolean) => {
            onOpenChange(nextOpen);
        },
        [onOpenChange]
    );

    const handleSelect = useCallback(
        (_range: DateRange | undefined, selectedDay: Date) => {
            if (!selectedRange?.from || (selectedRange?.from && selectedRange?.to)) {
                setSelectedRange({from: selectedDay, to: undefined});
                return;
            }

            const from = selectedRange.from;
            const to = selectedDay;

            if (from > to) {
                onDateRangeSelect({from: to, to: from});
            } else {
                onDateRangeSelect({from, to});
            }
            onOpenChange(false);
        },
        [selectedRange, onDateRangeSelect, onOpenChange]
    );

    return (
        <Drawer open={open} onOpenChange={handleOpenChange}>
            <DrawerContent className="outline-hidden">
                <DrawerHeader className="p-4 pb-0 flex flex-row items-center justify-between">
                    <div className="w-6"/>
                    <DrawerTitle className="text-base font-semibold text-foreground">
                        Select Date Range
                    </DrawerTitle>
                    <div className="w-6"/>
                </DrawerHeader>
                <DrawerDescription className="sr-only">
                    Select a date range
                </DrawerDescription>

                <MobileMonthCalendar
                    month={displayMonth}
                    onMonthChange={setDisplayMonth}
                    firstMonth={FIRST_ANALYTICS_MONTH}
                    lastMonth={lastMonth}
                    isWheelOpen={showWheelPicker}
                    onWheelOpenChange={setShowWheelPicker}
                    className={MOBILE_CALENDAR_HEIGHT_CLASS}
                >
                    <Calendar
                        mode="range"
                        selected={selectedRange}
                        onSelect={handleSelect}
                        month={displayMonth}
                        onMonthChange={setDisplayMonth}
                        disabled={{after: today}}
                        numberOfMonths={1}
                        showOutsideDays={false}
                        disableNavigation
                        weekStartsOn={1}
                        formatters={MOBILE_CALENDAR_FORMATTERS}
                        classNames={MOBILE_CALENDAR_CLASS_NAMES}
                        className="w-full"
                    />
                </MobileMonthCalendar>
            </DrawerContent>
        </Drawer>
    );
}
