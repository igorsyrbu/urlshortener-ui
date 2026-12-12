"use client";

import {useEffect, useState} from "react";
import {CalendarDays} from "lucide-react";
import {LazyMonthCalendar, preloadCalendar} from "@/components/analytics/LazyCalendar";
import {TimePicker, TimePickerContent, TimePickerTrigger} from "@/components/reui/time-picker";
import {Button} from "@/components/ui/button";
import {Popover, PopoverArrow, PopoverContent, PopoverTrigger} from "@/components/ui/popover";
import {LINK_EXPIRATION_COPY} from "@/lib/constants";
import {useDialogPortalContainer} from "@/lib/hooks/useDialogPortalContainer";
import {getTodayAtMidnight} from "@/lib/date-utils";
import {combineDayAndTime, DEFAULT_EXPIRATION_TIME, toTimeValue} from "@/lib/link-expiration";

interface ExpirationCalendarPickerProps {
    /** The date the text box reads now, if any. */
    date: Date | null;
    onPick: (date: Date) => void;
}

/**
 * Desktop: the calendar button of the expiration date box. It opens the same calendar as the analytics period picker,
 * one month and no day before today, with a 12-hour time picker and OK under it; each pick is written back into the
 * date box at once, OK only closes. While it is open everything but the calendar and its button is blurred, as behind
 * the option popover; the button's place must be a stacking context above the rest of the option's form.
 */
export function ExpirationCalendarPicker({date, onPick}: ExpirationCalendarPickerProps) {
    const [isOpen, setIsOpen] = useState(false);
    const [today] = useState(() => getTodayAtMidnight());
    const [unpickedTime, setUnpickedTime] = useState(DEFAULT_EXPIRATION_TIME);
    const time = date ? toTimeValue(date) : unpickedTime;
    // In the dialog box, outside the option's form: the dialog's scroll lock would otherwise freeze the time columns.
    const {attach: attachPortal, container: portalContainer} = useDialogPortalContainer();

    // The calendar chunk loads while the date is typed, so the popover opens at its final size.
    useEffect(() => {
        preloadCalendar();
    }, []);

    const handleDaySelect = (day: Date | undefined) => {
        if (day) onPick(combineDayAndTime(day, time));
    };

    const handleTimeChange = (value: string | null) => {
        if (!value) return;
        setUnpickedTime(value);
        if (date) onPick(combineDayAndTime(date, value));
    };

    return (
        <Popover open={isOpen} onOpenChange={setIsOpen}>
            {isOpen ? (
                // Inside the option popover, which sits above the rest of the dialog, so it blurs both; it reaches
                // past the dialog's edges, as the option popover can stick out of them.
                <div
                    aria-hidden
                    className="fixed -inset-[100vmax] bg-background/30 backdrop-blur-sm animate-in fade-in-0 duration-200"
                />
            ) : null}
            <PopoverTrigger asChild>
                <Button
                    ref={attachPortal}
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label={LINK_EXPIRATION_COPY.PICK_DATE}
                    className="relative text-muted-foreground hover:bg-primary/10 hover:text-primary"
                >
                    <CalendarDays className="size-4"/>
                </Button>
            </PopoverTrigger>
            <PopoverContent className="z-60 w-auto p-0" align="end" sideOffset={10} container={portalContainer}>
                <LazyMonthCalendar
                    autoFocus
                    mode="single"
                    selected={date ?? undefined}
                    onSelect={handleDaySelect}
                    defaultMonth={date ?? today}
                    weekStartsOn={1}
                    startMonth={today}
                    disabled={{before: today}}
                />
                <div className="flex items-center justify-between gap-3 border-t border-border px-3 py-2.5">
                    <TimePicker
                        hourCycle={12}
                        granularity="minute"
                        value={time}
                        onValueChange={handleTimeChange}
                        aria-label={LINK_EXPIRATION_COPY.TIME_LABEL}
                    >
                        <TimePickerTrigger className="h-8"/>
                        {/* Kept inside the calendar popover, so it is in the dialog box too. */}
                        <TimePickerContent portalled={false}/>
                    </TimePicker>
                    <Button type="button" size="sm" onClick={() => setIsOpen(false)}>
                        {LINK_EXPIRATION_COPY.CONFIRM_PICK}
                    </Button>
                </div>
                <PopoverArrow/>
            </PopoverContent>
        </Popover>
    );
}
