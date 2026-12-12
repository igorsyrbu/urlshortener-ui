"use client";

import {useState} from "react";
import {CalendarClock, Lock} from "lucide-react";
import {LinkExpirationOptionForm} from "@/components/links/LinkExpirationOptionForm";
import {LinkOptionChip} from "@/components/links/LinkOptionChip";
import {LinkOptionPopover} from "@/components/links/LinkOptionPopover";
import {LinkPasswordOptionForm} from "@/components/links/LinkPasswordOptionForm";
import {LINK_FORM_FIELD_IDS} from "@/components/links/link-form-constants";
import {LINK_EXPIRATION_COPY, LINK_PASSWORD_COPY} from "@/lib/constants";
import {formatShortDateTime} from "@/lib/format";
import type {LinkExpiration} from "@/lib/types";

export type LinkOption = "password" | "expiration";

interface LinkOptionsRowProps {
    isDesktop: boolean;
    /** `null` while the link is not protected. */
    password: string | null;
    /** The password is still loading: its chip waits. */
    isPasswordLoading: boolean;
    expiration: LinkExpiration | null;
    onPasswordChange: (password: string | null) => void;
    onExpirationChange: (expiration: LinkExpiration | null) => void;
    /** Mobile: an option's editor is a screen of the drawer, which the form opens. */
    onOpenScreen: (option: LinkOption) => void;
}

interface ExpirationChipText {
    label: string;
    /** Read before the date by screen readers only: the chip shows the bare date to stay short on a phone. */
    srLabelPrefix?: string;
}

function describeExpiration(expiration: LinkExpiration | null, now: Date): ExpirationChipText {
    if (expiration === null) return {label: LINK_EXPIRATION_COPY.CHIP_OFF};
    const date = new Date(expiration.expiresTimestamp);
    const isAhead = date.getTime() > now.getTime();
    return {
        label: formatShortDateTime(date, now),
        srLabelPrefix: isAhead ? LINK_EXPIRATION_COPY.CHIP_ON_PREFIX : LINK_EXPIRATION_COPY.CHIP_PAST_PREFIX,
    };
}

/**
 * The link's extra options as chips under the fields. A chip opens its editor: a popover on desktop, a screen of the
 * drawer on mobile. A set option shows its value, and only its icon takes the accent colour.
 */
export function LinkOptionsRow({isDesktop, password, isPasswordLoading, expiration, onPasswordChange, onExpirationChange, onOpenScreen}: LinkOptionsRowProps) {
    const [openOption, setOpenOption] = useState<LinkOption | null>(null);
    const [now] = useState(() => new Date());
    const isProtected = password !== null || isPasswordLoading;
    const chipSizeClass = isDesktop ? undefined : "h-9";

    const handleOpenChange = (option: LinkOption) => (isOpen: boolean) => setOpenOption(isOpen ? option : null);
    const close = () => setOpenOption(null);
    const commitPassword = (value: string | null) => {
        onPasswordChange(value);
        close();
    };
    const commitExpiration = (value: LinkExpiration | null) => {
        onExpirationChange(value);
        close();
    };

    const passwordChip = (
        <LinkOptionChip
            icon={Lock}
            label={isProtected ? LINK_PASSWORD_COPY.CHIP_ON : LINK_PASSWORD_COPY.FIELD_LABEL}
            srLabelPrefix={isProtected ? LINK_PASSWORD_COPY.FIELD_LABEL : undefined}
            isOn={isProtected}
            isOpen={openOption === "password"}
            disabled={isPasswordLoading}
            aria-busy={isPasswordLoading || undefined}
            onClick={isDesktop ? undefined : () => onOpenScreen("password")}
            className={chipSizeClass}
        />
    );
    const expirationText = describeExpiration(expiration, now);
    const expirationChip = (
        <LinkOptionChip
            icon={CalendarClock}
            label={expirationText.label}
            srLabelPrefix={expirationText.srLabelPrefix}
            isOn={expiration !== null}
            isOpen={openOption === "expiration"}
            onClick={isDesktop ? undefined : () => onOpenScreen("expiration")}
            className={chipSizeClass}
        />
    );

    if (!isDesktop) {
        return (
            <div className="-mx-6 flex gap-2 overflow-x-auto px-6 py-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                {passwordChip}
                {expirationChip}
                {isPasswordLoading ? <span role="status" className="sr-only">{LINK_PASSWORD_COPY.LOADING}</span> : null}
            </div>
        );
    }

    return (
        <div className="flex flex-wrap gap-2">
            <LinkOptionPopover isOpen={openOption === "password"} onOpenChange={handleOpenChange("password")} trigger={passwordChip}>
                <LinkPasswordOptionForm
                    variant="popover"
                    inputId={LINK_FORM_FIELD_IDS.PASSWORD}
                    savedPassword={password}
                    onSave={commitPassword}
                    onRemove={() => commitPassword(null)}
                    onCancel={close}
                />
            </LinkOptionPopover>
            <LinkOptionPopover isOpen={openOption === "expiration"} onOpenChange={handleOpenChange("expiration")} trigger={expirationChip}>
                <LinkExpirationOptionForm
                    variant="popover"
                    dateInputId={LINK_FORM_FIELD_IDS.EXPIRATION_DATE}
                    urlInputId={LINK_FORM_FIELD_IDS.EXPIRATION_URL}
                    savedExpiration={expiration}
                    onSave={commitExpiration}
                    onRemove={() => commitExpiration(null)}
                    onCancel={close}
                />
            </LinkOptionPopover>
            {isPasswordLoading ? <span role="status" className="sr-only">{LINK_PASSWORD_COPY.LOADING}</span> : null}
        </div>
    );
}
