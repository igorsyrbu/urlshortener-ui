import {BadgeVariant} from "@/components/ui/badge";

export interface TagItem {
    id: string;
    name: string;
    color: BadgeVariant;
    linkCount?: number;
}

export interface LinkItem {
    id: string;
    title: string;
    /** `null` (or absent in older test data) when the link has none. */
    description?: string | null;
    key?: string;
    shortUrl: string;
    longUrl: string;
    isActive: boolean;
    isPasswordProtected: boolean;
    isSuspended: boolean;
    /** ISO instant the link stops redirecting; `null` (or absent in older test data) when it never expires. */
    expiresTimestamp?: string | null;
    /** Where an expired link sends visitors; only set together with `expiresTimestamp`. */
    expirationUrl?: string | null;
    tagIds?: string[];
}

/** When a link stops redirecting, and where it sends visitors from then on (`null`: the expired page). */
export interface LinkExpiration {
    /** ISO instant. */
    expiresTimestamp: string;
    expirationUrl: string | null;
}

/** A link loaded for the edit form: the only shape that carries the password (`null` when unprotected). */
export interface EditableLink extends LinkItem {
    key: string;
    password: string | null;
}

export interface UserProfile {
    email: string;
    name: string;
    pictureUrl?: string;
}
