import {randomUUID} from "crypto";
import {tagsService} from "./TagsService";
import {memoryStore} from "./MemoryStore";
import type {PagedModel} from "./page";

export interface ShortLink {
  id: string;
  title: string;
  /** Trimmed; absent or null when the link has none, and then left out of responses like the backend's nulls. */
  description?: string | null;
  key: string;
  shortUrl: string;
  longUrl: string;
  isActive: boolean;
  isSuspended: boolean;
  /** Plain text in the mock; absent or null means the link is not protected. Never part of a list response. */
  password?: string | null;
  /** ISO instant from which the link no longer redirects; absent or null when it never expires. */
  expiresTimestamp?: string | null;
  /** Where an expired link sends visitors; only set together with `expiresTimestamp`. */
  expirationUrl?: string | null;
  tagIds?: string[];
}

/** A link as the API answers it: `password` only from `GET /shortlinks/:id`, and only for a protected link. */
export interface ShortLinkDto extends Omit<ShortLink, "password" | "description" | "expiresTimestamp" | "expirationUrl"> {
  description?: string;
  expiresTimestamp?: string;
  expirationUrl?: string;
  isPasswordProtected: boolean;
  password?: string;
  tagIds: string[];
}

export interface CreateShortLinkDto {
  longUrl: string;
  title?: string;
  description?: string | null;
  key: string;
  isActive?: boolean;
  isSuspended?: boolean;
  password?: string | null;
  expiresTimestamp?: string | null;
  expirationUrl?: string | null;
  tagIds?: string[];
}

export interface UpdateShortLinkDto {
  longUrl: string;
  title?: string;
  /** A full update: a missing or null description removes it. */
  description?: string | null;
  key: string;
  isActive?: boolean;
  isSuspended?: boolean;
  password?: string | null;
  /** A full update: a missing or null expiration removes it. */
  expiresTimestamp?: string | null;
  expirationUrl?: string | null;
  tagIds?: string[];
}

export const BULK_ACTIONS = ["archive", "unarchive", "suspend", "resume", "delete"] as const;
export type BulkAction = (typeof BULK_ACTIONS)[number];

/** Like `spring.data.web.pageable.default-page-size`, which the backend's `bulk.max-ids` follows. */
export const BULK_MAX_IDS = 20;

export interface BulkActionResult {
  processedIds: string[];
  notFoundIds: string[];
}

export type ShortLinkMutationResult =
  | { ok: true; link: ShortLinkDto }
  | { ok: false; status: 400 | 404 | 409; error: string };

export interface CsvImportFailure {
  shortLink: string | null;
  destinationUrl: string | null;
  reason: string;
}

export type ImportLinksResult =
  | { ok: true; imported: number; failed: CsvImportFailure[] }
  | { ok: false; error: string };

export interface CsvColumnIndexes {
  shortLink: number;
  destinationUrl: number;
  title: number;
  tags: number;
}

export interface PreparedCsvImport {
  columns: CsvColumnIndexes;
  rows: string[][];
}

export type PrepareCsvImportResult =
  | {ok: true; input: PreparedCsvImport}
  | {ok: false; error: string};

const CONFLICT_MESSAGE = "This short link is already taken.";
const PASSWORD_MIN_LENGTH = 5;
const PASSWORD_MAX_LENGTH = 50;
const PASSWORD_LENGTH_MESSAGE = `password must be between ${PASSWORD_MIN_LENGTH} and ${PASSWORD_MAX_LENGTH} characters`;
/** Like `urlshortener.shortlinks.max-description-length`; checked before trimming, as the backend's `@MaxSize` is. */
export const DESCRIPTION_MAX_LENGTH = 1000;
/** Like the backend's `max-long-url-length`, which also bounds `expirationUrl`. */
const EXPIRATION_URL_MAX_LENGTH = 2000;
const DESCRIPTION_LENGTH_MESSAGE = `description must be at most ${DESCRIPTION_MAX_LENGTH} characters`;

export class ShortLinksService {
  private static readonly CONSTANTS = {
    DEFAULT_TITLE: "Untitled Link",
    BASE_DOMAIN: "https://sho.rt",
  };

  private static readonly KEY_RULES = {
    MIN_LENGTH: 2,
    MAX_LENGTH: 30,
    PATTERN: /^[A-Za-z0-9-_]+$/,
  };

  private static readonly RANDOM_KEY_CHARS = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
  private static readonly RANDOM_KEY_LENGTH = 6;

  private static readonly EXPORT_HEADERS = [
    "Short link",
    "Destination URL",
    "Title",
    "Clicks",
    "Created at",
    "Updated at",
    "Tags",
    "Archive",
  ];

  private static readonly IMPORT_RULES = {
    MAX_ROWS: 1000,
    KEY_PATTERN: /^[A-Za-z0-9-_]+$/,
    KEY_MAX_LENGTH: 30,
    TITLE_MAX_LENGTH: 255,
    TAG_NAME_MAX_LENGTH: 50,
    URL_MAX_LENGTH: 2000,
    RESERVED_KEYS: [
      "shortlinks",
      "dashboard",
      "tags",
      "analytics",
      "login",
      "settings",
      "api",
      "public",
      "unlock",
      "link-expired",
    ],
  };

  private toDto(uuid: string, link: ShortLink): ShortLinkDto {
    const { password, description, expiresTimestamp, expirationUrl, ...publicFields } = link;
    return {
      ...publicFields,
      ...(description ? { description } : {}),
      ...(expiresTimestamp ? { expiresTimestamp } : {}),
      ...(expirationUrl ? { expirationUrl } : {}),
      isPasswordProtected: Boolean(password),
      tagIds: tagsService.getTagIdsForLink(uuid, link.id),
    };
  }

  private normalizeKey(key: string): string {
    return key.toLowerCase();
  }

  /**
   * Reserved keys are indistinguishable from taken ones by design:
   * the user must never learn that reservation exists.
   */
  private isReservedKey(key: string): boolean {
    return ShortLinksService.IMPORT_RULES.RESERVED_KEYS.includes(key.toLowerCase());
  }

  private validateKey(key: string): string | null {
    if (!key) return "key must not be blank";
    if (key.length < ShortLinksService.KEY_RULES.MIN_LENGTH) {
      return "Key must be between 2 and 30 characters.";
    }
    if (key.length > ShortLinksService.KEY_RULES.MAX_LENGTH) {
      return "Key must be 30 characters or fewer.";
    }
    if (!ShortLinksService.KEY_RULES.PATTERN.test(key)) {
      return "Key can only contain letters, numbers, underscores, and hyphens.";
    }
    return null;
  }

  private isKeyTaken(uuid: string, key: string, excludeId?: string): boolean {
    const normalized = this.normalizeKey(key);
    const userState = memoryStore.getUserState(uuid);
    return userState.links.some(
      (link) => link.id !== excludeId && this.normalizeKey(link.key) === normalized,
    );
  }

  private isGloballyTaken(key: string): boolean {
    const normalized = this.normalizeKey(key);
    for (const state of memoryStore.getAllUserStates()) {
      if (state.links.some((link) => this.normalizeKey(link.key) === normalized)) {
        return true;
      }
    }
    return false;
  }

  /**
   * Retrieves all active short links for a user.
   */
  public getAllLinks(uuid: string): ShortLinkDto[] {
    const userState = memoryStore.getUserState(uuid);
    return userState.links.map((link) => this.toDto(uuid, link));
  }

  /**
   * Retrieves a paginated list of short links.
   *
   * @param uuid - The user's custom UUID
   * @param page - The zero-based page index
   * @param size - The number of items per page
   * @returns A Page object containing the content and metadata
   */
  public getPaginatedLinks(uuid: string, page: number, size: number, showArchived: boolean = false, search?: string): PagedModel<ShortLinkDto> {
    const userState = memoryStore.getUserState(uuid);
    let links = showArchived ? userState.links : userState.links.filter((l) => l.isActive);

    if (search) {
      const q = search.toLowerCase();
      links = links.filter(
        (l) =>
          l.title.toLowerCase().includes(q) ||
          l.shortUrl.toLowerCase().includes(q) ||
          l.key.toLowerCase().includes(q) ||
          l.longUrl.toLowerCase().includes(q)
      );
    }

    const startIndex = page * size;
    const content = links.slice(startIndex, startIndex + size);
    const totalElements = links.length;

    return {
      content: content.map((link) => this.toDto(uuid, link)),
      page: {
        size,
        number: page,
        totalElements,
        totalPages: Math.ceil(totalElements / size),
      },
    };
  }

  /**
   * Retrieves multiple short links by their exact IDs.
   *
   * @param uuid - The user's custom UUID
   * @param ids - Array of ID strings
   * @returns An array of matched ShortLinks
   */
  public getLinksByIds(uuid: string, ids: string[]): ShortLinkDto[] {
    const idSet = new Set(ids);
    const userState = memoryStore.getUserState(uuid);
    return userState.links
      .filter((link) => idSet.has(link.id))
      .map((link) => this.toDto(uuid, link));
  }

  /** The only read that includes the password, for the owner's edit form. Null when the user has no such link. */
  public getLinkById(uuid: string, id: string): ShortLinkDto | null {
    const link = memoryStore.getUserState(uuid).links.find((candidate) => candidate.id === id);
    if (!link) return null;
    const dto = this.toDto(uuid, link);
    return link.password ? { ...dto, password: link.password } : dto;
  }

  /**
   * Creates a new short link from a DTO and prepends it to the in-memory array.
   * The `key` is required; taken keys are rejected with a 409 conflict.
   *
   * @param uuid - The user's custom UUID
   * @param dto - The configuration for the new ShortLink
   */
  public createLink(uuid: string, dto: CreateShortLinkDto): ShortLinkMutationResult {
    const key = readTrimmedString(dto.key);

    const keyError = this.validateKey(key);
    if (keyError) return { ok: false, status: 400, error: keyError };
    const longUrl = validateLongUrl(dto.longUrl);
    if (!longUrl.ok) return { ok: false, status: 400, error: longUrl.error };
    const password = validatePassword(dto.password);
    if (!password.ok) return { ok: false, status: 400, error: password.error };
    const description = validateDescription(dto.description);
    if (!description.ok) return { ok: false, status: 400, error: description.error };
    const expiration = validateExpiration(dto, null);
    if (!expiration.ok) return { ok: false, status: 400, error: expiration.error };
    if (this.isReservedKey(key)) {
      return { ok: false, status: 409, error: `Key '${key}' is already taken.` };
    }
    if (this.isKeyTaken(uuid, key)) {
      return { ok: false, status: 409, error: CONFLICT_MESSAGE };
    }

    const newLink: ShortLink = {
      id: randomUUID(),
      title: readTrimmedString(dto.title) || ShortLinksService.CONSTANTS.DEFAULT_TITLE,
      description: description.value,
      key,
      shortUrl: `${ShortLinksService.CONSTANTS.BASE_DOMAIN}/${key}`,
      longUrl: longUrl.value,
      isActive: typeof dto.isActive === "boolean" ? dto.isActive : true,
      isSuspended: typeof dto.isSuspended === "boolean" ? dto.isSuspended : false,
      password: password.value,
      ...expiration.value,
    };

    const tagIds = readTagIds(dto.tagIds);
    if (tagIds && tagIds.length > 0) {
      const validTagIds = tagsService.validateAndFilterTagIds(uuid, tagIds);
      if (validTagIds.length > 0) {
        tagsService.associateTagsWithLink(uuid, newLink.id, validTagIds);
      }
    }

    const userState = memoryStore.getUserState(uuid);
    userState.links.unshift(newLink);
    return { ok: true, link: this.toDto(uuid, newLink) };
  }

  /**
   * Updates an existing short link in memory by its ID.
   * Mirrors the real backend: PUT is a full update — `key` and `longUrl`
   * are required on every call. Partial payloads (e.g. `{id, isActive}`)
   * are rejected with a 400, just like production. A missing or null
   * `password` removes the protection for the same reason.
   * `key` is editable; re-casing the existing key is always accepted, while
   * switching to another taken key is rejected with a 409 conflict.
   *
   * @param uuid - The user's custom UUID
   * @param id - The ShortLink ID to update
   * @param dto - Full new field set (key + longUrl required)
   */
  public updateLink(uuid: string, id: string, dto: UpdateShortLinkDto): ShortLinkMutationResult {
    const key = readTrimmedString(dto.key);
    const keyError = this.validateKey(key);
    if (keyError) return { ok: false, status: 400, error: keyError };
    const longUrl = validateLongUrl(dto.longUrl);
    if (!longUrl.ok) return { ok: false, status: 400, error: longUrl.error };
    const password = validatePassword(dto.password);
    if (!password.ok) return { ok: false, status: 400, error: password.error };
    const description = validateDescription(dto.description);
    if (!description.ok) return { ok: false, status: 400, error: description.error };
    if (this.isReservedKey(key)) {
      return { ok: false, status: 409, error: `Key '${key}' is already taken.` };
    }

    const userState = memoryStore.getUserState(uuid);
    const links = userState.links;
    const index = links.findIndex((link) => link.id === id);
    if (index === -1) {
      return { ok: false, status: 404, error: "Link not found" };
    }

    const existingLink = links[index];
    const expiration = validateExpiration(dto, existingLink);
    if (!expiration.ok) return { ok: false, status: 400, error: expiration.error };

    const isReCasing = this.normalizeKey(key) === this.normalizeKey(existingLink.key);
    if (!isReCasing && this.isKeyTaken(uuid, key, id)) {
      return { ok: false, status: 409, error: CONFLICT_MESSAGE };
    }

    const updatedLink: ShortLink = {
      ...existingLink,
      key,
      shortUrl: `${ShortLinksService.CONSTANTS.BASE_DOMAIN}/${key}`,
      longUrl: longUrl.value,
      title: typeof dto.title === "string" ? dto.title : existingLink.title,
      description: description.value,
      isActive: typeof dto.isActive === "boolean" ? dto.isActive : existingLink.isActive,
      isSuspended: typeof dto.isSuspended === "boolean" ? dto.isSuspended : existingLink.isSuspended,
      password: password.value,
      ...expiration.value,
    };

    const tagIds = readTagIds(dto.tagIds);
    if (tagIds !== undefined) {
      const validTagIds = tagsService.validateAndFilterTagIds(uuid, tagIds);
      tagsService.associateTagsWithLink(uuid, id, validTagIds);
    }

    links[index] = updatedLink;
    return { ok: true, link: this.toDto(uuid, updatedLink) };
  }

  /**
   * Returns `true` when the key is already taken by one of the user's links
   * (case-insensitive) — mirroring the create/update conflict logic.
   */
  public keyExists(uuid: string, key: string): boolean {
    return this.isKeyTaken(uuid, key);
  }

  /**
   * Generates a random short key that is not already taken by any link in the store.
   */
  public generateRandomKey(): string {
    const chars = ShortLinksService.RANDOM_KEY_CHARS;
    const length = ShortLinksService.RANDOM_KEY_LENGTH;

    let key = "";
    do {
      key = Array.from(
        { length },
        () => chars[Math.floor(Math.random() * chars.length)],
      ).join("");
    } while (this.isGloballyTaken(key));

    return key;
  }

  /**
   * Finds a short link that is neither suspended nor expired by its short key, case-insensitively, across all users.
   * Archived links are included: archiving only hides a link from its owner's list.
   */
  public findByShortKey(key: string): ShortLink | null {
    const normalized = key.toLowerCase();
    const now = Date.now();
    for (const state of memoryStore.getAllUserStates()) {
      const link = state.links.find(
        (l) => !l.isSuspended && !isExpiredAt(l, now) && l.key.toLowerCase() === normalized,
      );
      if (link) return link;
    }
    return null;
  }

  /**
   * Deletes a short link from memory by its ID.
   * Also removes all tag associations for this link.
   *
   * @param uuid - The user's custom UUID
   * @param id - The ShortLink ID to delete
   * @returns true if removed, false if not found
   */
  public deleteLink(uuid: string, id: string): boolean {
    const userState = memoryStore.getUserState(uuid);
    const initialLength = userState.links.length;
    userState.links = userState.links.filter((link) => link.id !== id);

    const wasDeleted = userState.links.length < initialLength;
    if (wasDeleted) {
      // Clean up tag associations
      tagsService.removeLinkAssociations(uuid, id);
    }

    return wasDeleted;
  }

  /**
   * Applies one action to the caller's links among `ids`, like `POST /shortlinks/bulk/{action}`: duplicates are
   * dropped, unknown and foreign ids are reported as not found, and repeating a call is harmless.
   */
  public applyBulkAction(uuid: string, action: BulkAction, ids: string[]): BulkActionResult {
    const requestedIds = [...new Set(ids)];
    const userState = memoryStore.getUserState(uuid);
    const ownedIds = new Set(userState.links.map((link) => link.id));
    const processedIds = requestedIds.filter((id) => ownedIds.has(id));
    const notFoundIds = requestedIds.filter((id) => !ownedIds.has(id));

    if (action === "delete") {
      processedIds.forEach((id) => this.deleteLink(uuid, id));
      return { processedIds, notFoundIds };
    }

    const processed = new Set(processedIds);
    userState.links = userState.links.map((link) => (processed.has(link.id) ? applyFlagAction(link, action) : link));
    return { processedIds, notFoundIds };
  }

  /**
   * Builds a CSV export of the user's links, honoring the same
   * showArchived/search filters as the paginated list endpoint.
   * Cells starting with formula characters are prefixed against
   * spreadsheet formula injection, mirroring the real backend.
   */
  public exportLinksCsv(uuid: string, showArchived: boolean = false, search?: string): string {
    const links = this.getPaginatedLinks(
      uuid,
      0,
      Number.MAX_SAFE_INTEGER,
      showArchived,
      search,
    ).content;
    const userState = memoryStore.getUserState(uuid);
    const tagNames = new Map(userState.tags.map((tag) => [tag.id, tag.name]));
    const timestamp = new Date().toISOString();

    const rows = links.map((link) => [
      link.shortUrl,
      link.longUrl,
      link.title,
      "0",
      timestamp,
      timestamp,
      (link.tagIds ?? [])
        .map((id) => tagNames.get(id) ?? "")
        .filter(Boolean)
        .join(","),
      String(!link.isActive),
    ]);

    return [ShortLinksService.EXPORT_HEADERS, ...rows]
      .map((row) => row.map(escapeCsvCell).join(","))
      .join("\n");
  }

  /**
   * Imports links from raw CSV text. Unknown/extra columns are ignored;
   * rows without a usable destination fail individually instead of
   * rejecting the whole file. Returns per-row failures instead
   * of throwing, except for fail-fast validation of the whole file.
   * When generateTakenKeys is set, rows whose key is taken (or reserved,
   * which is never exposed to the user) get a fresh random key instead
   * of landing in `failed`.
   */
  public prepareCsvImport(csvText: string): PrepareCsvImportResult {
    const lines = csvText.split(/\r?\n/).filter((line) => line.trim().length > 0);
    if (lines.length === 0) {
      return { ok: false, error: "Empty file: a header row is required." };
    }

    const header = parseCsvLine(lines[0]).map((cell) => cell.toLowerCase());
    const columns = {
      shortLink: header.indexOf("short link"),
      destinationUrl: header.indexOf("destination url"),
      title: header.indexOf("title"),
      tags: header.indexOf("tags"),
    };
    if (columns.destinationUrl === -1) {
      return { ok: false, error: "'Destination URL' column is required." };
    }

    const dataLines = lines.slice(1);
    if (dataLines.length === 0) {
      return { ok: false, error: "No data rows found." };
    }
    if (dataLines.length > ShortLinksService.IMPORT_RULES.MAX_ROWS) {
      return {
        ok: false,
        error: `Too many rows: maximum ${ShortLinksService.IMPORT_RULES.MAX_ROWS} data rows per import.`,
      };
    }
    const rows = dataLines.map(parseCsvLine).filter((fields) => !isBlankRow(fields, columns));
    return {ok: true, input: {columns, rows}};
  }

  public importLinksCsv(uuid: string, csvText: string, generateTakenKeys: boolean = false): ImportLinksResult {
    const prepared = this.prepareCsvImport(csvText);
    if (!prepared.ok) return prepared;
    const failed: CsvImportFailure[] = [];
    let imported = 0;
    for (const fields of prepared.input.rows) {
      const failure = this.importCsvRow(uuid, fields, prepared.input.columns, generateTakenKeys);
      if (failure === null) {
        imported++;
      } else {
        failed.push(failure);
      }
    }
    return { ok: true, imported, failed };
  }

  /**
   * Imports a single CSV row. Returns null on success,
   * or the failure entry for the per-row results.
   * Taken and reserved keys are indistinguishable to the user:
   * both are regenerated when generateTakenKeys is set, and both
   * report as "Key is already taken." otherwise (no key name).
   */
  public importCsvRow(
    uuid: string,
    fields: string[],
    columns: CsvColumnIndexes,
    generateTakenKeys: boolean,
  ): CsvImportFailure | null {
    const rules = ShortLinksService.IMPORT_RULES;
    const rawShort = columns.shortLink === -1 ? "" : (fields[columns.shortLink] ?? "").trim();
    const rawDestination = (fields[columns.destinationUrl] ?? "").trim();
    const rawTitle = columns.title === -1 ? "" : (fields[columns.title] ?? "").trim();
    const rawTags = columns.tags === -1 ? "" : (fields[columns.tags] ?? "").trim();
    const echo = { shortLink: rawShort || null, destinationUrl: rawDestination || null };
    const fail = (reason: string): CsvImportFailure => ({ ...echo, reason });

    if (!rawDestination) {
      return fail("'Destination URL' is required.");
    }
    if (rawDestination.length > rules.URL_MAX_LENGTH) {
      return fail(`Destination URL exceeds the maximum length of ${rules.URL_MAX_LENGTH} characters.`);
    }
    if (!hasUrlHost(rawDestination)) {
      return fail("Destination URL is invalid.");
    }

    let key = rawShort ? (rawShort.split("/").pop() ?? "").trim() : "";
    if (!key) {
      key = this.generateRandomKey();
    }
    if (key.length > rules.KEY_MAX_LENGTH) {
      return fail(`Key exceeds the maximum length of ${rules.KEY_MAX_LENGTH} characters.`);
    }
    if (!rules.KEY_PATTERN.test(key)) {
      return fail(`Key '${key}' can only contain letters, numbers, underscores, and hyphens.`);
    }
    if (this.isReservedKey(key) || this.isGloballyTaken(key)) {
      if (generateTakenKeys) {
        key = this.generateRandomKey();
      } else {
        return fail("Key is already taken.");
      }
    }
    if (rawTitle.length > rules.TITLE_MAX_LENGTH) {
      return fail("Title exceeds the maximum length of 255 characters.");
    }

    const tagNames = parseTagNames(rawTags);
    for (const name of tagNames) {
      if (name.length > rules.TAG_NAME_MAX_LENGTH) {
        return fail(`Tag name exceeds the maximum length of ${rules.TAG_NAME_MAX_LENGTH} characters.`);
      }
    }
    const tagIds = tagNames.map((name) => tagsService.findOrCreateTagByName(uuid, name).id);

    const newLink: ShortLink = {
      id: randomUUID(),
      title: rawTitle || ShortLinksService.CONSTANTS.DEFAULT_TITLE,
      key,
      shortUrl: `${ShortLinksService.CONSTANTS.BASE_DOMAIN}/${key}`,
      longUrl: rawDestination,
      isActive: true,
      isSuspended: false,
    };
    memoryStore.getUserState(uuid).links.unshift(newLink);
    tagsService.associateTagsWithLink(uuid, newLink.id, tagIds);
    return null;
  }
}

export const shortLinksService = new ShortLinksService();

function applyFlagAction(link: ShortLink, action: Exclude<BulkAction, "delete">): ShortLink {
  switch (action) {
    case "archive":
      return { ...link, isActive: false };
    case "unarchive":
      return { ...link, isActive: true };
    case "suspend":
      return { ...link, isSuspended: true };
    case "resume":
      return { ...link, isSuspended: false };
  }
}

/**
 * Splits one CSV line into fields, honoring double-quoted sections
 * (embedded commas, escaped double quotes). Surrounding spaces trimmed.
 */
function parseCsvLine(line: string): string[] {
  const fields: string[] = [];
  let current = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"') {
        if (line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        current += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      fields.push(current);
      current = "";
    } else {
      current += ch;
    }
  }
  fields.push(current);
  return fields.map((field) => field.trim());
}

/**
 * Quotes a CSV cell, doubling embedded quotes. Cells starting with
 * formula characters are prefixed against spreadsheet formula injection.
 */
function escapeCsvCell(value: string): string {
  const guarded = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${guarded.replace(/"/g, '""')}"`;
}

/**
 * Splits a Tags cell on commas, trims, drops empties,
 * and dedupes case-insensitively keeping the first casing.
 */
function parseTagNames(rawTags: string): string[] {
  const seen = new Set<string>();
  const names: string[] = [];
  for (const name of rawTags.split(",").map((tag) => tag.trim()).filter(Boolean)) {
    const lower = name.toLowerCase();
    if (!seen.has(lower)) {
      seen.add(lower);
      names.push(name);
    }
  }
  return names;
}

/**
 * Mirrors the backend's `new URI(url).getHost() != null` syntax check:
 * any scheme with a host passes; parse failures and hostless values don't.
 */
function hasUrlHost(value: string): boolean {
  try {
    return new URL(value).host.length > 0;
  } catch {
    return false;
  }
}

type LongUrlValidation = { ok: true; value: string } | { ok: false; error: string };

/** One rule for POST and PUT: a non-blank http(s) URL. CSV import is looser on purpose, see `hasUrlHost`. */
function validateLongUrl(value: unknown): LongUrlValidation {
  const longUrl = readTrimmedString(value);
  if (!longUrl) return { ok: false, error: "longUrl must not be blank" };
  if (!isSafeHttpUrl(longUrl)) return { ok: false, error: "longUrl must be a valid URL" };
  return { ok: true, value: longUrl };
}

type OptionalStringValidation = { ok: true; value: string | null } | { ok: false; error: string };

/** Absent or null means "no protection". The value is case-sensitive and never trimmed, as on the backend. */
function validatePassword(value: unknown): OptionalStringValidation {
  if (value === undefined || value === null) return { ok: true, value: null };
  if (typeof value !== "string") return { ok: false, error: PASSWORD_LENGTH_MESSAGE };
  if (value.length < PASSWORD_MIN_LENGTH || value.length > PASSWORD_MAX_LENGTH) {
    return { ok: false, error: PASSWORD_LENGTH_MESSAGE };
  }
  return { ok: true, value };
}

function validateDescription(value: unknown): OptionalStringValidation {
  if (value === undefined || value === null) return { ok: true, value: null };
  if (typeof value !== "string" || value.length > DESCRIPTION_MAX_LENGTH) {
    return { ok: false, error: DESCRIPTION_LENGTH_MESSAGE };
  }
  return { ok: true, value: value.trim() || null };
}

type ExpirationFields = Pick<ShortLink, "expiresTimestamp" | "expirationUrl">;
type ExpirationValidation = { ok: true; value: ExpirationFields } | { ok: false; error: string };

/** Like the backend's `isExpiredAt`: the link stops redirecting at its expiry instant. */
function isExpiredAt(link: ShortLink, now: number): boolean {
  return Boolean(link.expiresTimestamp) && Date.parse(link.expiresTimestamp as string) <= now;
}

/**
 * The backend's expiration rules: an expiration URL needs an expiry, a new or changed expiry must be in the future (an
 * update may keep a past one unchanged), and the URL is an http(s) URL of at most `URL_MAX_LENGTH` characters.
 */
function validateExpiration(dto: Pick<CreateShortLinkDto, "expiresTimestamp" | "expirationUrl">, existing: ShortLink | null): ExpirationValidation {
  const rawTimestamp = dto.expiresTimestamp;
  const hasTimestamp = rawTimestamp !== undefined && rawTimestamp !== null;
  const timestamp = hasTimestamp ? Date.parse(String(rawTimestamp)) : Number.NaN;
  if (hasTimestamp && Number.isNaN(timestamp)) return { ok: false, error: "expiresTimestamp must be an ISO-8601 instant" };
  const expirationUrl = readTrimmedString(dto.expirationUrl) || null;
  if (expirationUrl && (!isSafeHttpUrl(expirationUrl) || expirationUrl.length > EXPIRATION_URL_MAX_LENGTH)) {
    return { ok: false, error: "expirationUrl must be a valid URL" };
  }
  if (!hasTimestamp) {
    return expirationUrl ? { ok: false, error: "expirationUrl requires expiresTimestamp" } : { ok: true, value: { expiresTimestamp: null, expirationUrl: null } };
  }
  const expiresTimestamp = new Date(timestamp).toISOString();
  const isUnchanged = existing?.expiresTimestamp === expiresTimestamp;
  if (!isUnchanged && timestamp <= Date.now()) return { ok: false, error: "expiresTimestamp must be in the future" };
  return { ok: true, value: { expiresTimestamp, expirationUrl } };
}

/** Request bodies are untyped JSON: a field declared as a string can arrive as a number, an array or null. */
function readTrimmedString(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function readTagIds(value: unknown): string[] | undefined {
  if (!Array.isArray(value)) return undefined;
  return value.filter((id): id is string => typeof id === "string");
}

function isSafeHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

/**
 * A row is blank when all four known columns are blank
 * (missing columns count as blank). Blank rows are skipped silently.
 */
function isBlankRow(fields: string[], columns: CsvColumnIndexes): boolean {
  const indexes = [columns.shortLink, columns.destinationUrl, columns.title, columns.tags];
  return indexes.every((index) => index === -1 || !(fields[index] ?? "").trim());
}
