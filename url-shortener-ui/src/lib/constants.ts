// ---------------------------------------------------------------------------
// Route paths
// ---------------------------------------------------------------------------

export const APP_NAME = "Short Links";

/** Page names shown in the dashboard header and in the browser tab title (`<name> | Short Links`). */
export const PAGE_TITLES = {
    LINKS: "Links",
    TAGS: "Tags",
    DASHBOARD: "Dashboard",
    ANALYTICS: "Analytics",
    SETTINGS: "Settings",
    LOGIN: "Sign in",
    SIGNING_IN: "Signing in",
    REPORT_ABUSE: "Report a link",
    LINK_PREVIEW: "Link preview",
    UNLOCK_LINK: "Protected link",
    LINK_SUSPENDED: "Link suspended",
} as const;

export const ROUTES = {
    HOME: "/",
    LOGIN: "/login",
    REPORT_ABUSE: "/report-abuse",
    INSPECT: (key: string) => `/inspect/${encodeURIComponent(key)}`,
    UNLOCK: (key: string) => `/unlock/${encodeURIComponent(key)}`,
    DASHBOARD: "/dashboard",
    LINKS: "/links",
    ANALYTICS: "/analytics",
    TAGS: "/tags",
    SETTINGS: "/settings",
} as const;

// ---------------------------------------------------------------------------
// API endpoints
// ---------------------------------------------------------------------------

export const API_ENDPOINTS = {
    SHORTLINKS: "/shortlinks",
    SHORTLINKS_RANDOM: "/shortlinks/random",
    SHORTLINKS_EXPORT: "/shortlinks/export",
    SHORTLINKS_IMPORT: "/shortlinks/import",
    SHORTLINKS_IMPORT_UPDATES: "/shortlinks/import/updates",
    SHORTLINKS_EXISTS: (key: string) => `/shortlinks/${key}/exists`,
    SHORTLINK_BY_ID: (id: string) => `/shortlinks/${encodeURIComponent(id)}`,
    SHORTLINK_UNLOCK: (key: string) => `/public/shortlinks/${encodeURIComponent(key)}/unlock`,
    SHORTLINKS_BY_IDS: "/shortlinks/byIds",
    SHORTLINKS_BULK: (action: BulkLinkAction) => `/shortlinks/bulk/${action}`,
    SHORTLINKS_PREVIEW: (key: string) => `/public/preview/${key}`,
    TAGS: "/tags",
    ANALYTICS: "/analytics",
    LONG_URL_TITLE: "/longurl/title",
    URL_CLEANER: "/urlcleaner",
    USERS_ME: "/users/me",
    USERS_ME_NAME: "/users/me/name",
    USERS_SESSIONS: "/users/sessions",
    USERS_SESSION: (id: string) => `/users/sessions/${id}`,
    USERS_SESSIONS_CURRENT: "/users/sessions/current",
    USERS_SESSIONS_OTHER: "/users/sessions/other",
    USERS_ME_PREFERENCES: "/users/me/preferences",
    TOKEN_REFRESH: "/token/refresh",
    OTT_GENERATE: "/ott/generate",
    AUTH_CODE_EXCHANGE: "/auth/code/exchange",
    ABUSE_REPORT: "/public/abuse/report",
    BILLING_SUBSCRIPTION: "/billing/subscription",
    BILLING_SUBSCRIPTION_UPGRADE: "/billing/subscription/upgrade",
    BILLING_CHECKOUT: "/billing/checkout",
    BILLING_PORTAL: "/billing/portal",
} as const;

// ---------------------------------------------------------------------------
// Accessibility
// ---------------------------------------------------------------------------

export const MAIN_CONTENT_ID = "main-content";
export const SKIP_TO_CONTENT_LABEL = "Skip to main content";

export const LINKS_LOAD_COPY = {
    LOAD_FAILED: "Couldn't load your links.",
    REFRESH_FAILED: "Couldn't refresh your links. The list below may be out of date.",
    DISMISS: "Dismiss",
} as const;

export const TAGS_LOAD_COPY = {
    LOAD_FAILED: "Couldn't load your tags.",
    REFRESH_FAILED: "Couldn't refresh your tags. The list below may be out of date.",
} as const;

/** Longer than the dialog and drawer close animations. */
export const EDIT_FORM_FORGET_DELAY_MS = 500;
export const LINK_PASSWORD_MIN_LENGTH = 5;
export const GENERATED_LINK_PASSWORD_LENGTH = 24;
export const LINK_PASSWORD_MAX_LENGTH = 50;

/** The backend's limit for a link description (`urlshortener.shortlinks.max-description-length`). */
export const LINK_DESCRIPTION_MAX_LENGTH = 1000;

export const LINK_DESCRIPTION_COPY = {
    LABEL: "Description",
    PLACEHOLDER: "What's this link for?",
    LIMIT_REACHED: `${LINK_DESCRIPTION_MAX_LENGTH} characters max`,
} as const;

export const LINK_PASSWORD_COPY = {
    FIELD_LABEL: "Password",
    /** The switch's accessible name; it starts with the visible `FIELD_LABEL` (WCAG 2.5.3). */
    TOGGLE_LABEL: "Password protection",
    TOGGLE_HINT: "Visitors must enter a password before they are redirected.",
    HINT_BUTTON: "About password protection",
    INPUT_LABEL: "Link password",
    INPUT_PLACEHOLDER: "Enter a password",
    SHOW: "Show password",
    HIDE: "Hide password",
    GENERATE: "Generate a random password",
    LENGTH_ERROR: `Password must be ${LINK_PASSWORD_MIN_LENGTH} to ${LINK_PASSWORD_MAX_LENGTH} characters.`,
    PROTECTED_BADGE: "Password protected",
    LOADING: "Loading password…",
    LOAD_FAILED: "Couldn't load this link.",
    /** The password chip of the link form while protection is on. */
    CHIP_ON: "Protected",
    REMOVE: "Remove password",
} as const;

/** Like the backend's `max-long-url-length`, which also bounds the expiration URL. */
export const LINK_EXPIRATION_URL_MAX_LENGTH = 2000;
/** How many years past this one the mobile expiration picker's year wheel reaches. */
export const LINK_EXPIRATION_PICKER_YEARS = 10;

export const LINK_EXPIRATION_COPY = {
    TITLE: "Link expiration",
    CHIP_OFF: "Expiration",
    CHIP_ON_PREFIX: "Expires",
    CHIP_PAST_PREFIX: "Expired",
    DATE_LABEL: "Date and time",
    DATE_PLACEHOLDER: 'e.g. "in 1 hour" or "next friday at noon"',
    PICK_DATE: "Pick a date and time",
    TIME_LABEL: "Time",
    HOUR_LABEL: "Hour",
    MINUTE_LABEL: "Minute",
    PERIOD_LABEL: "AM or PM",
    CONFIRM_PICK: "OK",
    DATE_UNREADABLE: 'Couldn\'t read that date. Try "next friday at noon".',
    DATE_IN_PAST: "Pick a time in the future.",
    URL_LABEL: "Expiration URL",
    URL_PLACEHOLDER: "https://example.com",
    URL_HELP_BUTTON: "About the expiration URL",
    URL_HELP: "Once the link has expired, visitors are sent to this URL instead of its destination.",
    URL_HINT: "Optional. Without it, visitors see the expired page.",
    URL_INVALID: "Please enter a valid URL (e.g. https://example.com)",
    REMOVE: "Remove expiration",
} as const;

/** The buttons shared by the link form's option editors (password, expiration). */
export const LINK_OPTION_COPY = {
    SAVE: "Save",
    DONE: "Done",
    CANCEL: "Cancel",
    REMOVE: "Remove",
    BACK: "Back to the link",
} as const;

/** Actions of `POST /shortlinks/bulk/{action}`; one request holds at most one page (`DEFAULT_PAGE_SIZE`) of links. */
export const BULK_LINK_ACTIONS = ["archive", "unarchive", "suspend", "resume", "delete"] as const;
export type BulkLinkAction = (typeof BULK_LINK_ACTIONS)[number];

interface BulkLinkActionCopy {
    VERB: string;
    PROGRESS: string;
    DONE: string;
    FAILED: string;
    DESCRIPTION: string;
}

export const BULK_LINK_ACTION_COPY = {
    archive: {
        VERB: "Archive",
        PROGRESS: "Archiving...",
        DONE: "archived",
        FAILED: "Couldn't archive the links. They're back in the list.",
        DESCRIPTION: "Archived links are hidden from your list but keep redirecting visitors and counting clicks.",
    },
    unarchive: {
        VERB: "Unarchive",
        PROGRESS: "Unarchiving...",
        DONE: "restored",
        FAILED: "Couldn't restore the links from the archive.",
        DESCRIPTION: "Unarchived links show up in your list again.",
    },
    suspend: {
        VERB: "Suspend",
        PROGRESS: "Suspending...",
        DONE: "suspended",
        FAILED: "Couldn't suspend the links.",
        DESCRIPTION: "Suspended links show visitors a suspended page instead of the original URL and don't count clicks.",
    },
    resume: {
        VERB: "Resume",
        PROGRESS: "Resuming...",
        DONE: "resumed",
        FAILED: "Couldn't resume the links.",
        DESCRIPTION: "Resumed links redirect visitors to the original URL again.",
    },
    delete: {
        VERB: "Delete",
        PROGRESS: "Deleting...",
        DONE: "deleted",
        FAILED: "Couldn't delete the links. They're back in the list.",
        DESCRIPTION: "Deleting these links will remove all of their analytics. This action cannot be undone.",
    },
} as const satisfies Record<BulkLinkAction, BulkLinkActionCopy>;

export const LINK_SELECTION_COPY = {
    BAR_LABEL: "Selected links",
    CLEAR: "Clear selection",
    START: "Select links",
    CANCEL: "Cancel selecting",
    SELECTED: (count: number) => `${count} selected`,
    SELECT: (shortUrl: string) => `Select ${shortUrl}`,
    LINK_LIST: "Links in this action",
    CONFIRMATION_TYPE: "phrase",
    ALREADY_GONE: (count: number) => `${count === 1 ? "1 link was" : `${count} links were`} already deleted.`,
} as const;

export const LINK_SUSPENDED_COPY = {
    BADGE: "Suspended: visitors see a suspended page instead of the destination",
    PAGE_HEADING: "This link is suspended",
    PAGE_DESCRIPTION: "Its owner has suspended this link for now. Try again later.",
    HOME: "Go to homepage",
} as const;

/** The lockout 429 carries no retry header; the submit button rests this long before the next try. */
export const UNLOCK_RATE_LIMIT_FALLBACK_SECONDS = 60;

export const UNLOCK_COPY = {
    TITLE: "This link is password protected",
    DESCRIPTION: "Enter the password to continue to the destination.",
    PASSWORD_LABEL: "Password",
    SUBMIT: "Continue",
    SUBMITTING: "Checking…",
    PASSWORD_REQUIRED: "Enter the password.",
    INCORRECT_PASSWORD: "Incorrect password",
    TOO_MANY_ATTEMPTS: "Too many attempts, try again later",
    CAPTCHA_FAILED: "Captcha verification failed. Please try again.",
    UNSAFE_DESTINATION: "This link's destination can't be opened.",
    NOT_FOUND_TITLE: "Link not found",
    NOT_FOUND_DESCRIPTION: "This short link doesn't exist, has been removed or is not password protected.",
    NOT_FOUND_ACTION: "Go to Short Links",
    REDIRECTING: "Redirecting…",
} as const;

export const INSPECT_PROTECTED_COPY = {
    TITLE: "Password protected",
    DESCRIPTION: "The owner protected this link with a password, so its destination is hidden. Open the link and enter the password to continue.",
    OPEN_LINK: "Open short link",
} as const;

export const LINK_ACTION_COPY = {
    ARCHIVE_FAILED: "Couldn't archive the link. It's back in the list.",
    UNARCHIVE_FAILED: "Couldn't restore the link from the archive.",
    DELETE_FAILED: "Couldn't delete the link. It's back in the list.",
    SUSPEND_FAILED: "Couldn't suspend the link.",
    RESUME_FAILED: "Couldn't resume the link.",
    ARCHIVED: "Link archived",
    UNARCHIVED: "Link restored",
    SUSPENDED: "Link suspended",
    RESUMED: "Link resumed",
    DELETED: "Link deleted",
    SAVED: "Link updated",
    RETRY: "Retry",
} as const;

export const ARCHIVED_FILTER_COPY = {
    SHOWING: "Showing archived links",
    HIDING: "Hiding archived links",
} as const;

export const SESSION_CHECK_COPY = {
    CHECKING: "Securing session...",
    UNAVAILABLE_TITLE: "Can't reach the server",
    UNAVAILABLE_DESCRIPTION: "Your session could not be checked. Check your connection and try again.",
    RETRY: "Try again",
} as const;

/** Visible keyboard-focus ring for custom focusable elements; same tokens as `Button` and `Input`. */
export const FOCUS_RING_CLASS = "focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px]";

export const QR_CODE_COPY = {
    COPY_FAILED: "Couldn't copy the QR code. Try downloading it instead.",
    DOWNLOAD_FAILED: "Couldn't download the QR code. Please try again.",
} as const;

/** Accessible names of icon-only controls. */
export const ICON_BUTTON_LABELS = {
    OPTIONS_MENU: "More options",
    SUGGEST_TITLE: "Suggest a title from the page",
    DOWNLOAD_QR: "Download QR code",
    COPY_QR: "Copy QR code",
    COPY_SHORT_LINK: "Copy short link",
    PREVIOUS_MONTH: "Previous month",
    NEXT_MONTH: "Next month",
    ACCOUNT_MENU: "Account menu",
} as const;

// ---------------------------------------------------------------------------
// Clipboard
// ---------------------------------------------------------------------------

export const COPY_FAILED_MESSAGE = "Couldn't copy to clipboard";
export const COPY_FAILED_LOG_MESSAGE = "Failed to copy to clipboard";
export const COPIED_ANNOUNCEMENT = "Copied to clipboard";

// ---------------------------------------------------------------------------
// UI timing constants (milliseconds)
// ---------------------------------------------------------------------------

export const COPY_FEEDBACK_DURATION_MS = 2000;

/** The check that replaces a copy icon pops in, so a successful copy is noticed. `transition-none` keeps `duration-*` from also animating other properties. */
export const COPIED_ICON_ENTER_CLASS = "animate-in fade-in zoom-in-50 duration-200 transition-none";
export const GLOW_FADE_DELAY_MS = 1000;
export const KEY_AVAILABILITY_CHECK_DEBOUNCE_MS = 600;
export const URL_CLEANER_DEBOUNCE_MS = 500;
export const URL_CLEANER_SUCCESS_DURATION_MS = 3000;

export const URL_CLEANER_TOOLTIP = "Removes tracking parameters like UTMs, click IDs, affiliate tags, and referral tags. Double-check if you rely on any of these";

// ---------------------------------------------------------------------------
// Tracker-detection preferences
// ---------------------------------------------------------------------------

export const TRACKER_MODE = {
    DISABLED: "DISABLE",
    SUGGEST: "SUGGEST",
    AUTO_CLEAN: "AUTO_CLEAN",
} as const;

type TrackerModeConstant = (typeof TRACKER_MODE)[keyof typeof TRACKER_MODE];

export const TRACKER_MODE_LABELS: Record<TrackerModeConstant, string> = {
    [TRACKER_MODE.DISABLED]: "Disable",
    [TRACKER_MODE.SUGGEST]: "Suggest",
    [TRACKER_MODE.AUTO_CLEAN]: "Auto-clean",
};

export const TRACKER_MODE_DESCRIPTIONS: Record<TrackerModeConstant, string> = {
    [TRACKER_MODE.DISABLED]: "Never check for trackers.",
    [TRACKER_MODE.SUGGEST]: "Detect trackers and show a suggestion to clean them.",
    [TRACKER_MODE.AUTO_CLEAN]: "Automatically remove trackers as you type.",
};

export const MAGIC_LINK_COOLDOWN_INTERVAL_MS = 1000;
export const MAGIC_LINK_COOLDOWN_STORAGE_KEY = "magicLinkCooldownByEmail";

/** Submit-button label while a Turnstile captcha has not produced a token yet. */
export const CAPTCHA_VERIFYING_LABEL = "Verifying...";
export const SHOW_ARCHIVED_STORAGE_KEY = "showArchived";
export const SHORTCUTS_ENABLED_STORAGE_KEY = "keyboardShortcutsEnabled";
export const THEME_PALETTE_STORAGE_KEY = "themePalette";

// ---------------------------------------------------------------------------
// Layout breakpoints (pixels) — align with Tailwind `lg` (1024px)
// ---------------------------------------------------------------------------

export const LARGE_SCREEN_MIN_WIDTH_PX = 1024;

/** Below this width the mobile layout (drawer/bottom-sheet) is shown. Aligns with Tailwind `sm` (640px). */
export const MOBILE_BREAKPOINT_PX = 640;

/** Shared by dashboard header + scroll region so controls align with page cards. */
export const DASHBOARD_CONTENT_SHELL_CLASS =
    "mx-auto w-full max-w-7xl px-4 md:px-8 lg:px-10";

// ---------------------------------------------------------------------------
// Scroll behaviour thresholds (pixels)
// ---------------------------------------------------------------------------

export const SCROLL_TOP_THRESHOLD = 10;
export const SCROLL_DELTA_THRESHOLD = 8;

// ---------------------------------------------------------------------------
// Confetti
// ---------------------------------------------------------------------------

export const CONFETTI_PARTICLE_COUNT = 30;
export const CONFETTI_SPREAD = 50;

// ---------------------------------------------------------------------------
// Links import / export
// ---------------------------------------------------------------------------

/** Max data rows (excluding header and blank lines) accepted per CSV import. */
export const MAX_IMPORT_DATA_ROWS = 1000;

const BYTES_PER_MEGABYTE = 1024 * 1024;

/**
 * Largest CSV the import reads into memory. Not the API's limit: 1000 rows with 2 KB URLs stay under 2 MB, so only a
 * wrong or runaway file reaches it, and it is rejected before being read.
 */
export const MAX_IMPORT_FILE_MEGABYTES = 5;
export const MAX_IMPORT_FILE_BYTES = MAX_IMPORT_FILE_MEGABYTES * BYTES_PER_MEGABYTE;

/** Filename prefix for CSV exports; full name is `<prefix>-YYYY-MM-DD.csv`. */
export const EXPORT_FILENAME_PREFIX = "shortlinks-export";

/** Delay before a single automatic retry when export hits rate limiting. */
export const EXPORT_RATE_LIMIT_RETRY_DELAY_MS = 1500;

/** Max destination URL length accepted by the export search filter. */
export const EXPORT_SEARCH_MAX_LENGTH = 2048;

// ---------------------------------------------------------------------------
// Pagination
// ---------------------------------------------------------------------------

export const DEFAULT_PAGE_SIZE = 20;

/** Pause after the last keystroke before a search is sent; Enter and Clear search at once. */
export const SEARCH_DEBOUNCE_MS = 300;

export const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

/** Shorter link searches count as no search: one character matches nearly every URL and costs a request for nothing. */
export const MIN_LINK_SEARCH_LENGTH = 2;

/**
 * Rows per loop of the decorative scrolling list in the empty states. About three are visible; the loop duration in
 * `globals.css` (`animate-vertical-scroll`, 32 s) is proportional to this count, so change both together.
 */
export const EMPTY_STATE_SCROLL_ROW_COUNT = 8;

// ---------------------------------------------------------------------------
// Analytics
// ---------------------------------------------------------------------------

export const DEFAULT_PERIOD_DAYS = 30;

/** Chart entry animations settle almost as soon as the data is there (recharts defaults to 1500 ms). */
export const CHART_ANIMATION_MS = 400;

export const TRY_AGAIN_LABEL = "Try again";

/** Shared look of a load error that replaces a whole list (links, tags, analytics). */
/** Full-height public screen (login, unlock, report abuse, auth callbacks, 404 and page-level error screens): content centred, `PublicPageFooter` at the bottom. */
export const PUBLIC_PAGE_SHELL_CLASS = "flex min-h-dvh w-full flex-col items-center justify-between bg-background px-4 py-10";

/** The dark bubble of an info tooltip next to a form option. */
export const INFO_TOOLTIP_CONTENT_CLASS = "max-w-64 rounded-xl bg-foreground px-4 py-3 text-sm font-normal leading-5 text-background shadow-lg border-foreground text-pretty text-left";
export const LIST_LOAD_ERROR_CLASS = "rounded-xl border-[0.5px] border-border bg-card p-10";

/** Link and tag lists and their skeletons share it, so the gap cannot drift between the two (DESIGN.md: `gap-3`). */
export const CARD_LIST_CLASS = "grid grid-cols-1 gap-3";

/**
 * Title line of a link card and its skeleton. `leading-4.5` (18px), not `leading-tight` (17.5px): the card's other rows
 * are whole pixels, so this keeps the card height whole and its centred avatar ring on the device pixel grid.
 */
export const LINK_CARD_TITLE_TEXT_CLASS = "text-sm leading-4.5 pt-0.5";

export const ANALYTICS_COPY = {
    LOAD_FAILED: "Couldn't load analytics for this period.",
    REFRESH_FAILED: "Couldn't update analytics. The numbers below are from your previous selection.",
    SECTION_FAILED: "Couldn't load this section.",
    RETRY: TRY_AGAIN_LABEL,
    UPDATING: "Updating analytics",
    NO_CLICKS: "No clicks in this period.",
} as const;

/** Breakdown cards show at most this many rows, the ones with the most clicks. */
export const ANALYTICS_VISIBLE_ROWS = 10;

/** Earliest year with analytics data; the date pickers allow every year from this one to the current one. */
export const FIRST_ANALYTICS_YEAR = 2026;

// ---------------------------------------------------------------------------
// Drawer / Bottom sheet — safe area
// ---------------------------------------------------------------------------

/** Default bottom padding for bottom sheets — includes iPhone home-indicator safe area. */
export const DRAWER_CONTENT_SAFE_AREA_BOTTOM_CLASS = "pb-[calc(1.5rem+env(safe-area-inset-bottom,0))]";

/** Larger bottom padding variant for drawers with extra chrome (e.g. mobile menu). */
export const DRAWER_CONTENT_SAFE_AREA_BOTTOM_MOBILE_MENU_CLASS =
    "pb-[calc(2.25rem+env(safe-area-inset-bottom,0))]";

// ---------------------------------------------------------------------------
// UI helpers
// ---------------------------------------------------------------------------

/** Shared class for shortcut-keybd indicators inside dropdown menus. */
export const SHORTCUT_KEY_CLASS = "ml-auto hidden sm:inline-flex min-w-5 max-w-5";

/** Shared class for the three-dots "more actions" trigger button on link/tag cards. */
export const MORE_ACTIONS_BUTTON_CLASS =
    "p-1 px-1.5 text-muted-foreground hover:text-foreground transition-colors focus:outline-none -mr-1";

// ---------------------------------------------------------------------------
// Default / fallback labels
// ---------------------------------------------------------------------------

export const DEFAULT_LINK_TITLE = "Untitled Link";
export const DEFAULT_JWT_TTL_DISPLAY = "1 hour";
export const SHORT_KEY_TAKEN_MESSAGE = "This short link is already taken.";

// ---------------------------------------------------------------------------
// Short link domain (mock-only, shown statically inside the create/edit forms)
// ---------------------------------------------------------------------------

export const MOCKED_SHORT_DOMAIN = "sho.rt";

// ---------------------------------------------------------------------------
// Chart colors — mirror the CSS custom properties so JS-only charts
// (e.g. Recharts `fill` prop) can reference a single source of truth.
// Distinct color choices are intentional for high-contrast visual categorization.
// ---------------------------------------------------------------------------

export const CHART_COLORS = {
    LOCATIONS: "#34d399",
    DEVICES: "#facc15",
    OS: "#22d3ee",
    REFERRERS: "#f472b6",
    TOP_LINKS: "#818cf8",
} as const;

// ---------------------------------------------------------------------------
// Favicon service
// ---------------------------------------------------------------------------

export const FAVICON_SERVICE_URL = "https://www.google.com/s2/favicons";
export const FAVICON_SIZE = 64;

// ---------------------------------------------------------------------------
// Country flag service
// ---------------------------------------------------------------------------


// ---------------------------------------------------------------------------
// Abuse report
// ---------------------------------------------------------------------------

export const ABUSE_REASONS = [
    "SPAM_OR_MISLEADING",
    "PHISHING_OR_MALWARE",
    "HARASSMENT_OR_THREATS",
    "ILLEGAL_CONTENT",
    "COPYRIGHT_OR_TRADEMARK",
    "IMPERSONATION",
    "OTHER",
] as const;

export type AbuseReason = (typeof ABUSE_REASONS)[number];

export const ABUSE_REASON_LABELS: Record<AbuseReason, string> = {
    SPAM_OR_MISLEADING: "Spam or misleading",
    PHISHING_OR_MALWARE: "Phishing or malware",
    HARASSMENT_OR_THREATS: "Harassment or threats",
    ILLEGAL_CONTENT: "Illegal content",
    COPYRIGHT_OR_TRADEMARK: "Copyright or trademark infringement",
    IMPERSONATION: "Impersonation",
    OTHER: "Other",
};

export const ABUSE_DESCRIPTION_MAX_LENGTH = 2000;

export const REPORT_ID_LABEL = "Report ID";
