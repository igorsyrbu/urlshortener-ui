import {fetchWithAuth} from "@/lib/api";
import {ApiError, requestJson, requestNoContent} from "@/lib/api-request";
import type {BulkActionResultDTO, LongUrlTitleResponse, PageDTO, RandomKeyResponse, ShortLinkDTO} from "@/lib/api-types";
import {API_ENDPOINTS, DEFAULT_LINK_TITLE, DEFAULT_PAGE_SIZE, SHORT_KEY_TAKEN_MESSAGE, type BulkLinkAction} from "@/lib/constants";
import {HTTP_CONFLICT, HTTP_NOT_FOUND, HTTP_OK} from "@/lib/http-status";
import {logger} from "@/lib/logger";
import type {EditableLink, LinkExpiration, LinkItem} from "@/lib/types";

export interface LinksPageParams {
    page: number;
    showArchived: boolean;
    /** The committed search; empty for none. */
    search: string;
}

export interface LinksPage {
    links: LinkItem[];
    page: number;
    totalElements: number;
    totalPages: number;
}

export function mapResponseToLinkItem(item: ShortLinkDTO): LinkItem {
    return {
        id: item.id,
        title: item.title || DEFAULT_LINK_TITLE,
        description: item.description ?? null,
        key: item.key,
        shortUrl: item.shortUrl,
        longUrl: item.longUrl,
        isActive: item.isActive,
        isPasswordProtected: item.isPasswordProtected,
        isSuspended: item.isSuspended,
        expiresTimestamp: item.expiresTimestamp ?? null,
        expirationUrl: item.expirationUrl ?? null,
        tagIds: item.tagIds,
    };
}

/**
 * One link with its password, for the edit form and for rebuilding a full `PUT` body. The password is never cached:
 * keep the result only as long as the form (or the request) that asked for it.
 */
export async function getLinkById(id: string, signal?: AbortSignal): Promise<EditableLink> {
    const item = await requestJson<ShortLinkDTO>(API_ENDPOINTS.SHORTLINK_BY_ID(id), {cache: "no-store", signal});
    return {...mapResponseToLinkItem(item), key: item.key, password: item.password ?? null};
}

function buildLinksPageEndpoint({page, showArchived, search}: LinksPageParams): string {
    const params = new URLSearchParams({page: String(page), size: String(DEFAULT_PAGE_SIZE), showArchived: String(showArchived)});
    if (search) params.set("search", search);
    return `${API_ENDPOINTS.SHORTLINKS}?${params}`;
}

export async function fetchLinksPage(params: LinksPageParams, signal?: AbortSignal): Promise<LinksPage> {
    const data = await requestJson<PageDTO<ShortLinkDTO>>(buildLinksPageEndpoint(params), {signal});
    const links = data.content.map(mapResponseToLinkItem);
    const pagination = data.page ?? data;
    return {
        links,
        page: pagination.number ?? params.page,
        totalElements: pagination.totalElements ?? links.length,
        totalPages: pagination.totalPages ?? 1,
    };
}

/**
 * `PUT /shortlinks` replaces the whole link, and a body without the password removes the protection. A list item never
 * holds the password, so the body is built from the link as the server has it now.
 */
async function saveStoredLinkWith(linkId: string, change: Pick<Partial<LinkItem>, "isActive" | "isSuspended">): Promise<void> {
    const link = await getLinkById(linkId);
    await requestNoContent(API_ENDPOINTS.SHORTLINKS, {
        method: "PUT",
        body: JSON.stringify({
            id: link.id,
            title: link.title,
            description: link.description ?? null,
            longUrl: link.longUrl,
            key: link.key,
            isActive: link.isActive,
            isSuspended: link.isSuspended,
            password: link.password,
            expiresTimestamp: link.expiresTimestamp ?? null,
            expirationUrl: link.expirationUrl ?? null,
            tagIds: [...(link.tagIds ?? [])],
            ...change,
        }),
    });
}

export async function saveArchiveStatus(linkId: string, archived: boolean): Promise<boolean> {
    try {
        await saveStoredLinkWith(linkId, {isActive: !archived});
        return true;
    } catch (error) {
        logger.error("Failed to update link archive status", error, {linkId});
        return false;
    }
}

export async function saveSuspensionStatus(linkId: string, suspended: boolean): Promise<boolean> {
    try {
        await saveStoredLinkWith(linkId, {isSuspended: suspended});
        return true;
    } catch (error) {
        logger.error("Failed to update link suspension status", error, {linkId});
        return false;
    }
}

/** Applies `action` to the links; resolves `null` when the request fails, so the caller can restore the list. */
export async function saveBulkAction(action: BulkLinkAction, linkIds: readonly string[]): Promise<BulkActionResultDTO | null> {
    try {
        return await requestJson<BulkActionResultDTO>(API_ENDPOINTS.SHORTLINKS_BULK(action), {
            method: "POST",
            body: JSON.stringify({ids: [...linkIds]}),
        });
    } catch (error) {
        logger.error("Failed to apply a bulk link action", error, {action, count: linkIds.length});
        return null;
    }
}

export async function deleteShortLink(linkId: string): Promise<boolean> {
    try {
        const res = await fetchWithAuth(`${API_ENDPOINTS.SHORTLINKS}/${linkId}`, {method: "DELETE"});
        if (!res.ok) logger.error("Failed to delete link", undefined, {status: res.status, linkId});
        return res.ok;
    } catch (error) {
        logger.error("Error deleting link", error, {linkId});
        return false;
    }
}

/** A link as the create endpoint returns it (the success screen shows it). */
export interface ShortLinkData {
    id: string;
    title: string;
    description?: string | null;
    longUrl: string;
    shortUrl: string;
    isActive?: boolean;
    isPasswordProtected?: boolean;
    tagIds?: string[];
}

export interface ShortLinkFields {
    longUrl: string;
    title: string;
    /** Trimmed; `null` saves the link without one (on an update it removes an existing one). */
    description: string | null;
    key: string;
    tagIds: string[];
    /** `null` saves the link without protection (on an update it removes an existing password). */
    password: string | null;
    /** `null` saves a link that never expires (on an update it removes an existing expiration). */
    expiration: LinkExpiration | null;
}

/** The key is taken (409); the link form shows the message next to the key field. */
export class ShortKeyConflictError extends ApiError {
    constructor() {
        super(HTTP_CONFLICT, SHORT_KEY_TAKEN_MESSAGE);
        this.name = "ShortKeyConflictError";
    }
}

function throwKeyConflictOrRethrow(error: unknown): never {
    if (error instanceof ApiError && error.status === HTTP_CONFLICT) throw new ShortKeyConflictError();
    throw error;
}

/** Rejects with `ShortKeyConflictError` for a taken key, otherwise with an `ApiError` or a network error. */
export function createShortLink({longUrl, title, description, key, tagIds, password, expiration}: ShortLinkFields): Promise<ShortLinkData> {
    return requestJson<ShortLinkData>(API_ENDPOINTS.SHORTLINKS, {
        method: "POST",
        body: JSON.stringify({
            longUrl, title, description: description ?? undefined, key, isActive: true, password: password ?? undefined,
            expiresTimestamp: expiration?.expiresTimestamp, expirationUrl: expiration?.expirationUrl ?? undefined,
            tagIds: tagIds.length > 0 ? [...tagIds] : undefined,
        }),
    }).catch(throwKeyConflictOrRethrow);
}

/**
 * Saves an edited link; rejects like `createShortLink`. `password` and the expiration are always sent: the update
 * replaces the whole link.
 */
export function updateShortLink(link: LinkItem, {longUrl, title, description, key, tagIds, password, expiration}: ShortLinkFields): Promise<void> {
    return requestNoContent(API_ENDPOINTS.SHORTLINKS, {
        method: "PUT",
        body: JSON.stringify({
            id: link.id, longUrl, title, description, key, isActive: link.isActive, isSuspended: link.isSuspended, password,
            expiresTimestamp: expiration?.expiresTimestamp ?? null, expirationUrl: expiration?.expirationUrl ?? null,
            tagIds: [...tagIds],
        }),
    }).catch(throwKeyConflictOrRethrow);
}

export interface LongUrlSuggestion {
    title: string | null;
    description: string | null;
}

/** The page title and description the backend found at `longUrl`; each is `null` when it found none. */
export async function fetchLongUrlSuggestion(longUrl: string): Promise<LongUrlSuggestion> {
    const data = await requestJson<LongUrlTitleResponse>(`${API_ENDPOINTS.LONG_URL_TITLE}?url=${encodeURIComponent(longUrl)}`);
    return {title: data.title?.trim() || null, description: data.description?.trim() || null};
}

/** `true` when another link uses the key, `false` when it is free, `null` when the answer says neither. */
export async function isShortKeyTaken(key: string): Promise<boolean | null> {
    const response = await fetchWithAuth(API_ENDPOINTS.SHORTLINKS_EXISTS(key));
    if (response.status === HTTP_OK) return true;
    if (response.status === HTTP_NOT_FOUND) return false;
    return null;
}

export async function fetchRandomKey(signal?: AbortSignal): Promise<string> {
    const data = await requestJson<RandomKeyResponse>(API_ENDPOINTS.SHORTLINKS_RANDOM, {signal});
    return data.key;
}
