"use client";

import {LinkFormModal} from "@/components/links/LinkFormModal";
import type {LinkFormSubmit} from "@/components/links/create-link-types";
import {useEditableLink} from "@/lib/hooks/useEditableLink";
import {updateShortLink} from "@/lib/links-api";
import type {LinkExpiration, LinkItem} from "@/lib/types";
import {withShortKey} from "@/lib/url-utils";

interface EditLinkModalProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    link: LinkItem | null;
    /** Called with the link as saved, so the list can show it before it reloads. */
    onSuccess: (savedLink: LinkItem) => void;
}

/**
 * The form opens at once from the list item, which has everything but the password. The password and the link as the
 * server has it now load meanwhile: the password chip waits (when the list says the link is protected)
 * and saving waits, because the update replaces the whole link.
 */
export function EditLinkModal({open, onOpenChange, link, onSuccess}: EditLinkModalProps) {
    const {link: editableLink, isLoading, hasFailed, retry} = useEditableLink(link?.id ?? null, open);
    const initialExpiration: LinkExpiration | null = link?.expiresTimestamp
        ? {expiresTimestamp: link.expiresTimestamp, expirationUrl: link.expirationUrl ?? null}
        : null;

    const handleSubmit: LinkFormSubmit = async (longUrl, title, key, tagIds, password, description, expiration) => {
        if (!editableLink) throw new Error("No link to edit");

        await updateShortLink(editableLink, {longUrl, title, description, key, tagIds, password, expiration});
        onSuccess({
            id: editableLink.id,
            isActive: editableLink.isActive,
            longUrl,
            title,
            description,
            key,
            shortUrl: withShortKey(editableLink.shortUrl, key),
            isPasswordProtected: password !== null,
            expiresTimestamp: expiration?.expiresTimestamp ?? null,
            expirationUrl: expiration?.expirationUrl ?? null,
            isSuspended: editableLink.isSuspended,
            tagIds: [...tagIds],
        });
    };

    return (
        <LinkFormModal
            open={open}
            onOpenChange={onOpenChange}
            title="Edit Link"
            submitLabel="Save"
            submittingLabel="Saving..."
            initialLongUrl={link?.longUrl}
            initialTitle={link?.title}
            initialDescription={link?.description ?? undefined}
            initialKey={link?.key}
            initialTagIds={link?.tagIds ? [...link.tagIds] : undefined}
            initialPassword={editableLink?.password ?? null}
            initialExpiration={initialExpiration}
            onSubmit={handleSubmit}
            isLoading={isLoading}
            isPasswordLoading={isLoading && link?.isPasswordProtected === true}
            hasLoadFailed={hasFailed}
            onRetry={retry}
            enableUrlCleaner
        />
    );
}
