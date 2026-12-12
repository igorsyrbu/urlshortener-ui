import {screen, waitFor, within} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {afterEach, beforeEach, describe, expect, it, vi} from "vitest";
import {LinkFormFields} from "@/components/links/LinkFormFields";
import type {LinkFormSubmit} from "@/components/links/create-link-types";
import {ShortKeyConflictError} from "@/lib/links-api";
import {fetchWithAuth} from "@/lib/api";
import {
    API_ENDPOINTS,
    DEFAULT_LINK_TITLE,
    KEY_AVAILABILITY_CHECK_DEBOUNCE_MS,
    LINK_EXPIRATION_COPY,
    LINK_OPTION_COPY,
    LINK_PASSWORD_COPY,
    LINK_DESCRIPTION_COPY,
    LINK_DESCRIPTION_MAX_LENGTH,
    LINK_PASSWORD_MAX_LENGTH,
    LINK_PASSWORD_MIN_LENGTH,
    SHORT_KEY_TAKEN_MESSAGE,
    TRACKER_MODE,
    URL_CLEANER_DEBOUNCE_MS,
    ICON_BUTTON_LABELS,
} from "@/lib/constants";
import {usePreferencesStore} from "@/lib/store/preferences";
import {allTagsQueryOptions} from "@/lib/query/tag-queries";
import type {LinkExpiration, TagItem} from "@/lib/types";
import {formatExpirationInput} from "@/lib/link-expiration";
import {formatFullDateTime, formatShortDateTime} from "@/lib/format";
import {createTestQueryClient, renderWithQuery} from "@/test/query-utils";
import {getRequestsTo, routeFetchWithAuth} from "@/test/link-form-utils";
import {peekPrefetchedRandomKey, prefetchRandomKey, resetRandomKeyPrefetchForTests} from "@/lib/random-key";
import {createTag} from "@/test/tag-utils";
import {TAG_CREATE_FAILED_MESSAGE} from "@/lib/tag-constants";

const media = vi.hoisted(() => ({isDesktop: true}));

vi.mock("@/lib/hooks/useMediaQuery", () => ({
    useIsDesktop: () => media.isDesktop,
    useIsMobile: () => !media.isDesktop,
}));
vi.mock("@/lib/api", () => ({fetchWithAuth: vi.fn()}));
// Render the real calendar synchronously: waiting for the lazy chunk races findBy timeouts under load.
vi.mock("@/components/analytics/LazyCalendar", async () => ({
    LazyCalendar: (await import("@/components/ui/calendar")).Calendar,
    LazyMonthCalendar: (await import("@/components/ui/calendar")).Calendar,
    preloadCalendar: () => undefined,
}));
vi.mock("@/components/links/LazyExpirationMobilePicker", async () => ({
    LazyExpirationMobilePicker: (await import("@/components/links/ExpirationMobilePicker")).ExpirationMobilePicker,
    preloadExpirationMobilePicker: () => undefined,
}));

type SubmitHandler = LinkFormSubmit;

const SUBMIT_LABEL = "Create";
const SUBMITTING_LABEL = "Creating...";
const GENERATED_KEY = "gen-key";
const INVALID_URL_MESSAGE = "Please enter a valid URL (e.g. https://example.com)";
const KEY_FORMAT_MESSAGE = "Key can only contain letters, numbers, and hyphens.";
const KEY_GENERATION_FAILED_MESSAGE = "Failed to generate a random key. Please type one manually.";
const KEY_REQUIRED_MESSAGE = "Key is required.";
const KEY_AVAILABILITY_TIMEOUT_MS = KEY_AVAILABILITY_CHECK_DEBOUNCE_MS * 3;

interface RenderOptions {
    onSubmit?: SubmitHandler;
    autoGenerateKey?: boolean;
    enableTitleSuggestion?: boolean;
    enableUrlCleaner?: boolean;
    initialLongUrl?: string;
    initialTitle?: string;
    initialDescription?: string;
    initialKey?: string;
    initialTagIds?: string[];
    initialPassword?: string | null;
    initialExpiration?: LinkExpiration | null;
    tags?: TagItem[];
}

function renderForm(options: RenderOptions = {}): {onSubmit: ReturnType<typeof vi.fn<SubmitHandler>>, onCancel: () => void} {
    const onSubmit = vi.fn<SubmitHandler>(options.onSubmit ?? (async () => undefined));
    const onCancel = vi.fn();
    const queryClient = createTestQueryClient();
    queryClient.setQueryData(allTagsQueryOptions.queryKey, options.tags ?? []);
    renderWithQuery(
        <LinkFormFields
            title="Create link"
            submitLabel={SUBMIT_LABEL}
            submittingLabel={SUBMITTING_LABEL}
            onSubmit={onSubmit}
            onCancel={onCancel}
            autoGenerateKey={options.autoGenerateKey}
            enableTitleSuggestion={options.enableTitleSuggestion}
            enableUrlCleaner={options.enableUrlCleaner}
            initialLongUrl={options.initialLongUrl}
            initialTitle={options.initialTitle}
            initialDescription={options.initialDescription}
            initialKey={options.initialKey}
            initialTagIds={options.initialTagIds}
            initialPassword={options.initialPassword}
            initialExpiration={options.initialExpiration}
        />,
        queryClient,
    );
    return {onSubmit, onCancel};
}

function getUrlInput(): HTMLElement {
    return screen.getByLabelText("Destination URL");
}

function getKeyInput(): HTMLElement {
    return screen.getByLabelText("Short Link");
}

async function waitForUrlAutofocus(): Promise<void> {
    await waitFor(() => expect(getUrlInput()).toHaveFocus());
}

function getSubmitButton(): HTMLElement {
    return screen.getByRole("button", {name: new RegExp(`^(${SUBMIT_LABEL}|${SUBMITTING_LABEL})`)});
}

function getSuggestTitleButton(): HTMLElement {
    return screen.getByRole("button", {name: ICON_BUTTON_LABELS.SUGGEST_TITLE});
}

function mockPreferences(mode: string): () => Response {
    return () => Response.json({urlCleanerMode: mode});
}

async function fillUrlAndKey(user: ReturnType<typeof userEvent.setup>, url: string, key: string): Promise<void> {
    await user.type(getUrlInput(), url);
    await user.type(getKeyInput(), key);
}

describe("LinkFormFields", () => {
    beforeEach(() => {
        media.isDesktop = true;
        usePreferencesStore.setState({trackerMode: null, hasLoaded: false, isLoading: false, isSaving: false});
        routeFetchWithAuth({});
    });

    afterEach(() => { vi.useRealTimers(); resetRandomKeyPrefetchForTests(); });

    describe("short key generation", () => {
        it("fills the key field with a generated key when auto generation is enabled", async () => {
            routeFetchWithAuth({[API_ENDPOINTS.SHORTLINKS_RANDOM]: () => Response.json({key: GENERATED_KEY})});

            renderForm({autoGenerateKey: true});

            await waitFor(() => expect(getKeyInput()).toHaveValue(GENERATED_KEY));
        });

        it("shows a key prefetched before opening on the first render, without asking for another", async () => {
            routeFetchWithAuth({[API_ENDPOINTS.SHORTLINKS_RANDOM]: () => Response.json({key: GENERATED_KEY})});
            prefetchRandomKey();
            await vi.waitFor(() => expect(peekPrefetchedRandomKey()).toBe(GENERATED_KEY));

            renderForm({autoGenerateKey: true});

            expect(getKeyInput()).toHaveValue(GENERATED_KEY);
            expect(getRequestsTo(API_ENDPOINTS.SHORTLINKS_RANDOM)).toHaveLength(1);
            expect(peekPrefetchedRandomKey()).toBeNull();
        });

        it("asks the user to type a key when generation fails", async () => {
            routeFetchWithAuth({[API_ENDPOINTS.SHORTLINKS_RANDOM]: () => new Response(null, {status: 500})});

            renderForm({autoGenerateKey: true});

            expect(await screen.findByText(KEY_GENERATION_FAILED_MESSAGE)).toBeInTheDocument();
            expect(getKeyInput()).toHaveValue("");
        });

        it("replaces the current key when the shuffle button is pressed", async () => {
            const user = userEvent.setup();
            routeFetchWithAuth({[API_ENDPOINTS.SHORTLINKS_RANDOM]: () => Response.json({key: GENERATED_KEY})});
            renderForm({initialKey: "manual"});

            await user.click(screen.getByRole("button", {name: "Generate a random short link"}));

            await waitFor(() => expect(getKeyInput()).toHaveValue(GENERATED_KEY));
        });

        it("generates a new key when the user empties the field and leaves it", async () => {
            const user = userEvent.setup();
            routeFetchWithAuth({[API_ENDPOINTS.SHORTLINKS_RANDOM]: () => Response.json({key: GENERATED_KEY})});
            renderForm({initialKey: "manual"});
            await waitForUrlAutofocus();

            await user.clear(getKeyInput());
            await user.tab();

            await waitFor(() => expect(getKeyInput()).toHaveValue(GENERATED_KEY));
        });
    });

    describe("short key validation", () => {
        it("rejects characters other than letters, digits and hyphens", async () => {
            const user = userEvent.setup();
            renderForm();
            await waitForUrlAutofocus();

            await user.type(getKeyInput(), "bad key!");

            expect(screen.getByText(KEY_FORMAT_MESSAGE)).toBeInTheDocument();
        });

        it("rejects keys longer than thirty characters", async () => {
            const user = userEvent.setup();
            renderForm();
            await waitForUrlAutofocus();

            await user.type(getKeyInput(), "a".repeat(31));

            expect(screen.getByText("Key must be 30 characters or fewer.")).toBeInTheDocument();
        });

        it("reports a taken key and blocks submission once the availability check answers 200", async () => {
            const user = userEvent.setup();
            routeFetchWithAuth({[API_ENDPOINTS.SHORTLINKS_EXISTS("taken")]: () => new Response(null, {status: 200})});
            renderForm({initialLongUrl: "https://example.com"});

            await user.type(getKeyInput(), "taken");

            expect(await screen.findByText(SHORT_KEY_TAKEN_MESSAGE, {}, {timeout: KEY_AVAILABILITY_TIMEOUT_MS})).toBeInTheDocument();
            expect(getSubmitButton()).toBeDisabled();
        });

        it("clears the taken message when the key becomes available", async () => {
            const user = userEvent.setup();
            routeFetchWithAuth({
                [API_ENDPOINTS.SHORTLINKS_EXISTS("taken")]: () => new Response(null, {status: 200}),
                [API_ENDPOINTS.SHORTLINKS_EXISTS("taken2")]: () => new Response(null, {status: 404}),
            });
            renderForm({initialLongUrl: "https://example.com"});
            await user.type(getKeyInput(), "taken");
            await screen.findByText(SHORT_KEY_TAKEN_MESSAGE, {}, {timeout: KEY_AVAILABILITY_TIMEOUT_MS});

            await user.type(getKeyInput(), "2");

            await waitFor(() => expect(screen.queryByText(SHORT_KEY_TAKEN_MESSAGE)).not.toBeInTheDocument(),
                {timeout: KEY_AVAILABILITY_TIMEOUT_MS});
        });

        it("does not check availability of the key the link already owns", async () => {
            vi.useFakeTimers({shouldAdvanceTime: true});
            const user = userEvent.setup({advanceTimers: vi.advanceTimersByTime});
            renderForm({initialKey: "mine"});
            await waitForUrlAutofocus();

            await user.type(getKeyInput(), "X");
            await user.type(getKeyInput(), "{Backspace}");
            await vi.advanceTimersByTimeAsync(KEY_AVAILABILITY_CHECK_DEBOUNCE_MS);

            expect(getRequestsTo(API_ENDPOINTS.SHORTLINKS_EXISTS("mine"))).toHaveLength(0);
        });
    });

    describe("destination URL", () => {
        it("disables submit while the URL is empty", () => {
            renderForm();

            expect(getSubmitButton()).toBeDisabled();
        });

        it("prefixes a bare domain with https when the field loses focus", async () => {
            const user = userEvent.setup();
            renderForm();

            await user.type(getUrlInput(), "example.com/page");
            await user.tab();

            expect(getUrlInput()).toHaveValue("https://example.com/page");
        });

        it("shows an error for an invalid URL when the field loses focus", async () => {
            const user = userEvent.setup();
            renderForm();

            await user.type(getUrlInput(), "not a url");
            await user.tab();

            expect(screen.getByText(INVALID_URL_MESSAGE)).toBeInTheDocument();
        });

        it("clears the URL error as soon as the user edits the field", async () => {
            const user = userEvent.setup();
            renderForm();
            await user.type(getUrlInput(), "nope");
            await user.tab();

            await user.type(getUrlInput(), "x");

            expect(screen.queryByText(INVALID_URL_MESSAGE)).not.toBeInTheDocument();
        });
    });

    describe("submission", () => {
        it("submits the normalized URL, default title, key and selected tags", async () => {
            const user = userEvent.setup();
            const {onSubmit} = renderForm({initialTagIds: ["tag-1"]});

            await fillUrlAndKey(user, "example.com", "my-key");
            await user.click(getSubmitButton());

            expect(onSubmit).toHaveBeenCalledExactlyOnceWith("https://example.com", DEFAULT_LINK_TITLE, "my-key", ["tag-1"], null, null, null);
        });

        it("submits a trimmed custom title", async () => {
            const user = userEvent.setup();
            const {onSubmit} = renderForm({initialLongUrl: "https://example.com", initialKey: "k"});

            await user.type(screen.getByLabelText("Title"), "  My title  ");
            await user.click(getSubmitButton());

            expect(onSubmit).toHaveBeenCalledWith("https://example.com", "My title", "k", [], null, null, null);
        });

        it("submits a trimmed description", async () => {
            const user = userEvent.setup();
            const {onSubmit} = renderForm({initialLongUrl: "https://example.com", initialKey: "k"});

            await user.type(screen.getByLabelText(LINK_DESCRIPTION_COPY.LABEL), "  Launch docs  ");
            await user.click(getSubmitButton());

            expect(onSubmit).toHaveBeenCalledWith("https://example.com", DEFAULT_LINK_TITLE, "k", [], null, "Launch docs", null);
        });

        it("caps the description and mentions the limit only once it is reached", async () => {
            const user = userEvent.setup();
            renderForm({initialDescription: "d".repeat(LINK_DESCRIPTION_MAX_LENGTH - 1)});
            const description = screen.getByLabelText(LINK_DESCRIPTION_COPY.LABEL);
            const hadLimitNoteBelowLimit = screen.queryByText(LINK_DESCRIPTION_COPY.LIMIT_REACHED) !== null;
            await waitForUrlAutofocus();

            await user.type(description, "dd");

            expect(hadLimitNoteBelowLimit).toBe(false);
            expect(description).toHaveAttribute("maxLength", String(LINK_DESCRIPTION_MAX_LENGTH));
            expect(description).toHaveValue("d".repeat(LINK_DESCRIPTION_MAX_LENGTH));
            expect(screen.getByText(LINK_DESCRIPTION_COPY.LIMIT_REACHED)).toBeInTheDocument();
        });

        it("does not submit and reports an invalid URL", async () => {
            const user = userEvent.setup();
            const {onSubmit} = renderForm({initialKey: "k"});

            await user.type(getUrlInput(), "invalid url");
            await user.click(getSubmitButton());

            expect(screen.getByText(INVALID_URL_MESSAGE)).toBeInTheDocument();
            expect(onSubmit).not.toHaveBeenCalled();
        });

        it("announces the URL error, links it to the field and focuses the field", async () => {
            const user = userEvent.setup();
            renderForm({initialKey: "k"});

            await user.type(getUrlInput(), "invalid url");
            await user.click(getSubmitButton());

            expect(screen.getByRole("alert")).toHaveTextContent(INVALID_URL_MESSAGE);
            expect(getUrlInput()).toHaveAttribute("aria-invalid", "true");
            expect(getUrlInput()).toHaveAccessibleDescription(INVALID_URL_MESSAGE);
            await waitFor(() => expect(getUrlInput()).toHaveFocus());
        });

        it("does not submit without a key", async () => {
            const user = userEvent.setup();
            const {onSubmit} = renderForm({initialLongUrl: "https://example.com"});

            await user.click(getSubmitButton());

            expect(screen.getByText(KEY_REQUIRED_MESSAGE)).toBeInTheDocument();
            expect(onSubmit).not.toHaveBeenCalled();
        });

        it("does not submit a key with forbidden characters", async () => {
            const user = userEvent.setup();
            const {onSubmit} = renderForm({initialLongUrl: "https://example.com", initialKey: "bad key"});

            await user.click(getSubmitButton());

            expect(screen.getByText(KEY_FORMAT_MESSAGE)).toBeInTheDocument();
            expect(onSubmit).not.toHaveBeenCalled();
        });

        it("waits for a pending key generation and submits the generated key", async () => {
            const user = userEvent.setup();
            let resolveKey: (response: Response) => void = () => undefined;
            routeFetchWithAuth({
                [API_ENDPOINTS.SHORTLINKS_RANDOM]: () => new Promise<Response>((resolve) => { resolveKey = resolve; }),
            });
            const {onSubmit} = renderForm({autoGenerateKey: true, initialLongUrl: "https://example.com"});

            await user.click(getSubmitButton());
            resolveKey(Response.json({key: GENERATED_KEY}));

            await waitFor(() => expect(onSubmit).toHaveBeenCalledWith("https://example.com", DEFAULT_LINK_TITLE, GENERATED_KEY, [], null, null, null));
        });

        it("shows the submitting label and disables both buttons while the request is pending", async () => {
            const user = userEvent.setup();
            let finishSubmit: () => void = () => undefined;
            renderForm({
                initialLongUrl: "https://example.com",
                initialKey: "k",
                onSubmit: () => new Promise<void>((resolve) => { finishSubmit = resolve; }),
            });

            await user.click(getSubmitButton());

            expect(await screen.findByRole("button", {name: new RegExp(SUBMITTING_LABEL)})).toBeDisabled();
            expect(screen.getByRole("button", {name: "Cancel"})).toBeDisabled();
            finishSubmit();
        });

        it("shows the conflict message under the key and re-enables the form when the key is taken", async () => {
            const user = userEvent.setup();
            renderForm({
                initialLongUrl: "https://example.com",
                initialKey: "k",
                onSubmit: async () => { throw new ShortKeyConflictError(); },
            });

            await user.click(getSubmitButton());

            expect(await screen.findByText(SHORT_KEY_TAKEN_MESSAGE)).toBeInTheDocument();
            expect(screen.getByRole("button", {name: "Cancel"})).toBeEnabled();
        });

        it("keeps the form usable when the submit handler fails for another reason", async () => {
            const user = userEvent.setup();
            renderForm({
                initialLongUrl: "https://example.com",
                initialKey: "k",
                onSubmit: async () => { throw new Error("boom"); },
            });

            await user.click(getSubmitButton());

            await waitFor(() => expect(getSubmitButton()).toBeEnabled());
            expect(screen.queryByText(SHORT_KEY_TAKEN_MESSAGE)).not.toBeInTheDocument();
        });

        it("cancels through the cancel button", async () => {
            const user = userEvent.setup();
            const {onCancel} = renderForm();

            await user.click(screen.getByRole("button", {name: "Cancel"}));

            expect(onCancel).toHaveBeenCalledOnce();
        });
    });

    describe("title suggestion", () => {
        it("fills the title suggested by the server for the destination URL", async () => {
            const user = userEvent.setup();
            routeFetchWithAuth({[API_ENDPOINTS.LONG_URL_TITLE]: () => Response.json({title: "  Server title  "})});
            renderForm({enableTitleSuggestion: true, initialLongUrl: "https://example.com/post"});

            await user.click(getSuggestTitleButton());

            await waitFor(() => expect(screen.getByLabelText("Title")).toHaveValue("Server title"));
            expect(getRequestsTo(`${API_ENDPOINTS.LONG_URL_TITLE}?url=${encodeURIComponent("https://example.com/post")}`)).toHaveLength(1);
        });

        it("fills an empty description with the page's description", async () => {
            const user = userEvent.setup();
            routeFetchWithAuth({[API_ENDPOINTS.LONG_URL_TITLE]: () => Response.json({title: "Server title", description: " Page summary "})});
            renderForm({enableTitleSuggestion: true, initialLongUrl: "https://example.com/post"});

            await user.click(getSuggestTitleButton());

            await waitFor(() => expect(screen.getByLabelText(LINK_DESCRIPTION_COPY.LABEL)).toHaveValue("Page summary"));
        });

        it("keeps a description the user already wrote", async () => {
            const user = userEvent.setup();
            routeFetchWithAuth({[API_ENDPOINTS.LONG_URL_TITLE]: () => Response.json({title: "Server title", description: "Page summary"})});
            renderForm({enableTitleSuggestion: true, initialLongUrl: "https://example.com/post", initialDescription: "Mine"});

            await user.click(getSuggestTitleButton());

            await waitFor(() => expect(screen.getByLabelText("Title")).toHaveValue("Server title"));
            expect(screen.getByLabelText(LINK_DESCRIPTION_COPY.LABEL)).toHaveValue("Mine");
        });

        it("derives the title from the hostname when the server has no title", async () => {
            const user = userEvent.setup();
            routeFetchWithAuth({[API_ENDPOINTS.LONG_URL_TITLE]: () => Response.json({title: "   "})});
            renderForm({enableTitleSuggestion: true, initialLongUrl: "https://my-shop.example.com/post"});

            await user.click(getSuggestTitleButton());

            await waitFor(() => expect(screen.getByLabelText("Title")).toHaveValue("My Shop"));
        });

        it("derives the title from the hostname when the title request fails", async () => {
            const user = userEvent.setup();
            routeFetchWithAuth({[API_ENDPOINTS.LONG_URL_TITLE]: () => new Response(null, {status: 502})});
            renderForm({enableTitleSuggestion: true, initialLongUrl: "https://example.com"});

            await user.click(getSuggestTitleButton());

            await waitFor(() => expect(screen.getByLabelText("Title")).toHaveValue("Example"));
        });

        it("disables the suggestion button until there is a destination URL", () => {
            renderForm({enableTitleSuggestion: true});

            expect(getSuggestTitleButton()).toBeDisabled();
        });
    });

    describe("password protection", () => {
        const PASSWORD = "secret-pass";
        const PROTECTED_CHIP_NAME = `${LINK_PASSWORD_COPY.FIELD_LABEL} ${LINK_PASSWORD_COPY.CHIP_ON}`;

        function getPasswordInput(): HTMLElement {
            return screen.getByLabelText(LINK_PASSWORD_COPY.INPUT_LABEL);
        }

        async function openPasswordEditor(user: ReturnType<typeof userEvent.setup>, chipName: string = LINK_PASSWORD_COPY.FIELD_LABEL): Promise<void> {
            await user.click(screen.getByRole("button", {name: chipName}));
            await screen.findByLabelText(LINK_PASSWORD_COPY.INPUT_LABEL);
        }

        it("starts without protection for a new link", () => {
            renderForm({initialLongUrl: "https://example.com", initialKey: "k"});

            expect(screen.getByRole("button", {name: LINK_PASSWORD_COPY.FIELD_LABEL})).toBeInTheDocument();
            expect(screen.queryByRole("button", {name: PROTECTED_CHIP_NAME})).not.toBeInTheDocument();
        });

        it("sets a password in the popover, marks the chip Protected and submits it", async () => {
            const user = userEvent.setup();
            const {onSubmit} = renderForm({initialLongUrl: "https://example.com", initialKey: "k"});

            await openPasswordEditor(user);
            await user.type(getPasswordInput(), PASSWORD);
            await user.click(screen.getByRole("button", {name: LINK_OPTION_COPY.SAVE}));
            await user.click(getSubmitButton());

            expect(screen.getByRole("button", {name: PROTECTED_CHIP_NAME})).toBeInTheDocument();
            expect(onSubmit).toHaveBeenCalledExactlyOnceWith("https://example.com", DEFAULT_LINK_TITLE, "k", [], PASSWORD, null, null);
        });

        it("saves the password, not the link, when Enter is pressed in the popover", async () => {
            const user = userEvent.setup();
            const {onSubmit} = renderForm({initialLongUrl: "https://example.com", initialKey: "k"});

            await openPasswordEditor(user);
            await user.type(getPasswordInput(), `${PASSWORD}{Enter}`);

            expect(await screen.findByRole("button", {name: PROTECTED_CHIP_NAME})).toBeInTheDocument();
            expect(onSubmit).not.toHaveBeenCalled();
        });

        it("drops a typed password on Cancel", async () => {
            const user = userEvent.setup();
            const {onSubmit} = renderForm({initialLongUrl: "https://example.com", initialKey: "k"});

            await openPasswordEditor(user);
            await user.type(getPasswordInput(), PASSWORD);
            await user.click(within(screen.getByRole("dialog")).getByRole("button", {name: LINK_OPTION_COPY.CANCEL}));
            await user.click(getSubmitButton());

            expect(onSubmit.mock.calls[0][4]).toBeNull();
        });

        it("keeps surrounding spaces, as the password is not trimmed", async () => {
            const user = userEvent.setup();
            const {onSubmit} = renderForm({initialLongUrl: "https://example.com", initialKey: "k", initialPassword: " abcde "});

            await user.click(getSubmitButton());

            expect(onSubmit.mock.calls[0][4]).toBe(" abcde ");
        });

        it("removes the protection from the popover", async () => {
            const user = userEvent.setup();
            const {onSubmit} = renderForm({initialLongUrl: "https://example.com", initialKey: "k", initialPassword: PASSWORD});

            await openPasswordEditor(user, PROTECTED_CHIP_NAME);
            await user.click(screen.getByRole("button", {name: LINK_OPTION_COPY.REMOVE}));
            await user.click(getSubmitButton());

            expect(screen.getByRole("button", {name: LINK_PASSWORD_COPY.FIELD_LABEL})).toBeInTheDocument();
            expect(onSubmit.mock.calls[0][4]).toBeNull();
        });

        it.each([
            ["shorter than the minimum", "a".repeat(LINK_PASSWORD_MIN_LENGTH - 1)],
            ["empty", ""],
        ])("refuses a password that is %s and focuses the field", async (_case, password) => {
            const user = userEvent.setup();
            renderForm({initialLongUrl: "https://example.com", initialKey: "k"});

            await openPasswordEditor(user);
            if (password) await user.type(getPasswordInput(), password);
            await user.click(screen.getByRole("button", {name: LINK_OPTION_COPY.SAVE}));

            expect(await screen.findByText(LINK_PASSWORD_COPY.LENGTH_ERROR)).toBeInTheDocument();
            await waitFor(() => expect(getPasswordInput()).toHaveFocus());
            expect(screen.queryByRole("button", {name: PROTECTED_CHIP_NAME})).not.toBeInTheDocument();
        });

        it("accepts a password of the maximum length and stops typing beyond it", async () => {
            const user = userEvent.setup();
            const {onSubmit} = renderForm({initialLongUrl: "https://example.com", initialKey: "k"});

            await openPasswordEditor(user);
            await user.type(getPasswordInput(), "x".repeat(LINK_PASSWORD_MAX_LENGTH + 1));
            await user.click(screen.getByRole("button", {name: LINK_OPTION_COPY.SAVE}));
            await user.click(getSubmitButton());

            expect(onSubmit.mock.calls[0][4]).toBe("x".repeat(LINK_PASSWORD_MAX_LENGTH));
        });

        it("hides the password until the eye button reveals it", async () => {
            const user = userEvent.setup();
            renderForm({initialLongUrl: "https://example.com", initialKey: "k", initialPassword: PASSWORD});

            await openPasswordEditor(user, PROTECTED_CHIP_NAME);
            expect(getPasswordInput()).toHaveAttribute("type", "password");
            await user.click(screen.getByRole("button", {name: LINK_PASSWORD_COPY.SHOW}));

            expect(getPasswordInput()).toHaveAttribute("type", "text");
            expect(screen.getByRole("button", {name: LINK_PASSWORD_COPY.HIDE})).toBeInTheDocument();
        });

        it("sets the password on its own screen of the drawer on mobile", async () => {
            media.isDesktop = false;
            const user = userEvent.setup();
            const {onSubmit} = renderForm({initialLongUrl: "https://example.com", initialKey: "k"});

            await openPasswordEditor(user);
            await user.type(getPasswordInput(), PASSWORD);
            await user.click(screen.getByRole("button", {name: LINK_OPTION_COPY.DONE}));
            await user.click(await screen.findByRole("button", {name: SUBMIT_LABEL}));

            expect(onSubmit.mock.calls[0][4]).toBe(PASSWORD);
        });
    });

    describe("expiration", () => {
        const FUTURE_DATE = new Date(2099, 11, 31, 17, 0);
        const EXPIRATION_URL = "https://example.com/ended";

        function getDateInput(): HTMLElement {
            return screen.getByLabelText(LINK_EXPIRATION_COPY.DATE_LABEL);
        }

        async function openExpirationEditor(user: ReturnType<typeof userEvent.setup>, chipName: string | RegExp = LINK_EXPIRATION_COPY.CHIP_OFF): Promise<void> {
            await user.click(screen.getByRole("button", {name: chipName}));
            await screen.findByLabelText(LINK_EXPIRATION_COPY.DATE_LABEL);
        }

        it("reads a typed date, shows it, and submits it with the expiration URL", async () => {
            const user = userEvent.setup();
            const {onSubmit} = renderForm({initialLongUrl: "https://example.com", initialKey: "k"});

            await openExpirationEditor(user);
            await user.type(getDateInput(), formatExpirationInput(FUTURE_DATE));
            expect(await screen.findByText(formatFullDateTime(FUTURE_DATE))).toBeInTheDocument();
            await user.type(screen.getByLabelText(LINK_EXPIRATION_COPY.URL_LABEL), "example.com/ended");
            await user.click(screen.getByRole("button", {name: LINK_OPTION_COPY.SAVE}));
            await user.click(getSubmitButton());

            const chipLabel = `${LINK_EXPIRATION_COPY.CHIP_ON_PREFIX} ${formatShortDateTime(FUTURE_DATE, new Date())}`;
            expect(screen.getByRole("button", {name: chipLabel})).toBeInTheDocument();
            expect(onSubmit.mock.calls[0][6]).toEqual({expiresTimestamp: FUTURE_DATE.toISOString(), expirationUrl: EXPIRATION_URL});
        });

        it("reads plain words like \"in 1 hour\"", async () => {
            const user = userEvent.setup();
            renderForm({initialLongUrl: "https://example.com", initialKey: "k"});

            await openExpirationEditor(user);
            await user.type(getDateInput(), "in 1 hour");

            await waitFor(() => expect(screen.getByRole("button", {name: LINK_OPTION_COPY.SAVE})).toBeEnabled());
        });

        it.each([
            ["a date in the past", "Jan 1, 2020, 5:00 PM", LINK_EXPIRATION_COPY.DATE_IN_PAST],
            ["text that names no date", "whenever works", LINK_EXPIRATION_COPY.DATE_UNREADABLE],
        ])("refuses %s", async (_case, text, message) => {
            const user = userEvent.setup();
            renderForm({initialLongUrl: "https://example.com", initialKey: "k"});

            await openExpirationEditor(user);
            await user.type(getDateInput(), text);

            expect(await screen.findByText(message)).toBeInTheDocument();
            expect(screen.getByRole("button", {name: LINK_OPTION_COPY.SAVE})).toBeDisabled();
        });

        it("refuses an expiration URL that is not a URL and focuses it", async () => {
            const user = userEvent.setup();
            renderForm({initialLongUrl: "https://example.com", initialKey: "k"});

            await openExpirationEditor(user);
            await user.type(getDateInput(), formatExpirationInput(FUTURE_DATE));
            await waitFor(() => expect(screen.getByRole("button", {name: LINK_OPTION_COPY.SAVE})).toBeEnabled());
            await user.type(screen.getByLabelText(LINK_EXPIRATION_COPY.URL_LABEL), "not a url");
            await user.click(screen.getByRole("button", {name: LINK_OPTION_COPY.SAVE}));

            expect(await screen.findByText(LINK_EXPIRATION_COPY.URL_INVALID)).toBeInTheDocument();
            await waitFor(() => expect(screen.getByLabelText(LINK_EXPIRATION_COPY.URL_LABEL)).toHaveFocus());
        });

        it("fills the box with the day and the 12-hour time picked in the calendar on desktop", async () => {
            const user = userEvent.setup();
            renderForm({initialLongUrl: "https://example.com", initialKey: "k"});
            const today = new Date();

            await openExpirationEditor(user);
            await user.click(screen.getByRole("button", {name: LINK_EXPIRATION_COPY.PICK_DATE}));
            const todayButton = document.querySelector<HTMLButtonElement>("[data-today] button");
            if (todayButton === null) throw new Error("The calendar shows no today");
            await user.click(todayButton);

            const atNoon = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 12, 0);
            expect(getDateInput()).toHaveValue(formatExpirationInput(atNoon));
            await user.click(screen.getByRole("button", {name: LINK_EXPIRATION_COPY.TIME_LABEL}));
            await user.click(within(await screen.findByRole("listbox", {name: "Hour"})).getByRole("option", {name: "11"}));
            await user.click(within(screen.getByRole("listbox", {name: "Minute"})).getByRole("option", {name: "59"}));
            await user.click(within(screen.getByRole("listbox", {name: "AM/PM"})).getByRole("option", {name: "PM"}));
            const lateEvening = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 23, 59);
            await waitFor(() => expect(getDateInput()).toHaveValue(formatExpirationInput(lateEvening)));
            await user.keyboard("{Escape}");
            await user.click(screen.getByRole("button", {name: LINK_EXPIRATION_COPY.CONFIRM_PICK}));

            await waitFor(() => expect(screen.queryByRole("grid")).not.toBeInTheDocument());
        });

        it("fills the box with the day and the time picked on the wheels on mobile, after Done", async () => {
            media.isDesktop = false;
            const user = userEvent.setup();
            renderForm({initialLongUrl: "https://example.com", initialKey: "k"});
            const today = new Date();

            await openExpirationEditor(user);
            await user.click(screen.getByRole("button", {name: LINK_EXPIRATION_COPY.PICK_DATE}));
            await user.click(screen.getByRole("button", {name: ICON_BUTTON_LABELS.NEXT_MONTH}));
            await user.click(screen.getByRole("button", {name: /\s1st,/}));
            await user.click(screen.getByRole("button", {name: new RegExp(`^${LINK_EXPIRATION_COPY.TIME_LABEL} `)}));
            screen.getByRole("listbox", {name: LINK_EXPIRATION_COPY.HOUR_LABEL}).focus();
            await user.keyboard("{ArrowUp}");
            screen.getByRole("listbox", {name: LINK_EXPIRATION_COPY.MINUTE_LABEL}).focus();
            await user.keyboard("{ArrowUp}");
            screen.getByRole("listbox", {name: LINK_EXPIRATION_COPY.PERIOD_LABEL}).focus();
            await user.keyboard("{ArrowDown}");
            await user.click(screen.getByRole("button", {name: LINK_OPTION_COPY.DONE}));

            const lateEvening = new Date(today.getFullYear(), today.getMonth() + 1, 1, 23, 59);
            expect(getDateInput()).toHaveValue(formatExpirationInput(lateEvening));
        });

        describe("on today, at 3:00 PM", () => {
            beforeEach(() => {
                vi.useFakeTimers({toFake: ["Date"]});
                vi.setSystemTime(new Date(2026, 10, 21, 15, 0));
            });

            afterEach(() => {
                vi.useRealTimers();
            });

            it("moves the time to the next minute and springs a past time on the wheels back to it", async () => {
                media.isDesktop = false;
                const user = userEvent.setup();
                renderForm({initialLongUrl: "https://example.com", initialKey: "k"});

                await openExpirationEditor(user);
                await user.click(screen.getByRole("button", {name: LINK_EXPIRATION_COPY.PICK_DATE}));
                await user.click(screen.getByRole("button", {name: /November 21st, 2026/}));
                const timeButton = screen.getByRole("button", {name: new RegExp(`^${LINK_EXPIRATION_COPY.TIME_LABEL} `)});
                expect(timeButton).toHaveTextContent("3:01 PM");
                await user.click(timeButton);
                screen.getByRole("listbox", {name: LINK_EXPIRATION_COPY.HOUR_LABEL}).focus();
                await user.keyboard("{ArrowUp}");

                expect(timeButton).toHaveTextContent("2:01 PM");
                await waitFor(() => expect(timeButton).toHaveTextContent("3:01 PM"));
            });
        });

        it("drops the mobile pick on the back arrow", async () => {
            media.isDesktop = false;
            const user = userEvent.setup();
            renderForm({initialLongUrl: "https://example.com", initialKey: "k"});

            await openExpirationEditor(user);
            await user.click(screen.getByRole("button", {name: LINK_EXPIRATION_COPY.PICK_DATE}));
            const todayButton = document.querySelector<HTMLButtonElement>("[data-today] button");
            if (todayButton === null) throw new Error("The calendar shows no today");
            await user.click(todayButton);
            await user.click(screen.getByRole("button", {name: LINK_OPTION_COPY.BACK}));

            expect(getDateInput()).toHaveValue("");
        });

        it("keeps an expiry the link already has, even once it has passed", async () => {
            const user = userEvent.setup();
            const pastExpiration = {expiresTimestamp: "2020-01-01T17:00:30.123Z", expirationUrl: null};
            const {onSubmit} = renderForm({initialLongUrl: "https://example.com", initialKey: "k", initialExpiration: pastExpiration});

            await openExpirationEditor(user, new RegExp(`^${LINK_EXPIRATION_COPY.CHIP_PAST_PREFIX}`));
            await waitFor(() => expect(screen.getByRole("button", {name: LINK_OPTION_COPY.SAVE})).toBeEnabled());
            await user.click(screen.getByRole("button", {name: LINK_OPTION_COPY.SAVE}));
            await user.click(getSubmitButton());

            expect(onSubmit.mock.calls[0][6]).toEqual(pastExpiration);
        });

        it("removes the expiration from the popover", async () => {
            const user = userEvent.setup();
            const {onSubmit} = renderForm({
                initialLongUrl: "https://example.com", initialKey: "k",
                initialExpiration: {expiresTimestamp: FUTURE_DATE.toISOString(), expirationUrl: EXPIRATION_URL},
            });

            await openExpirationEditor(user, new RegExp(`^${LINK_EXPIRATION_COPY.CHIP_ON_PREFIX}`));
            await user.click(screen.getByRole("button", {name: LINK_OPTION_COPY.REMOVE}));
            await user.click(getSubmitButton());

            expect(screen.getByRole("button", {name: LINK_EXPIRATION_COPY.CHIP_OFF})).toBeInTheDocument();
            expect(onSubmit.mock.calls[0][6]).toBeNull();
        });

        it("sets the expiration on its own screen of the drawer on mobile", async () => {
            media.isDesktop = false;
            const user = userEvent.setup();
            const {onSubmit} = renderForm({initialLongUrl: "https://example.com", initialKey: "k"});

            await openExpirationEditor(user);
            await user.type(getDateInput(), formatExpirationInput(FUTURE_DATE));
            await waitFor(() => expect(screen.getByRole("button", {name: LINK_OPTION_COPY.DONE})).toBeEnabled());
            await user.click(screen.getByRole("button", {name: LINK_OPTION_COPY.DONE}));
            await user.click(await screen.findByRole("button", {name: SUBMIT_LABEL}));

            expect(onSubmit.mock.calls[0][6]).toEqual({expiresTimestamp: FUTURE_DATE.toISOString(), expirationUrl: null});
        });
    });

    describe("tag selection", () => {
        it("lists selected tags on the form and submits their ids on desktop", async () => {
            const user = userEvent.setup();
            const tag = createTag({id: "tag-9", name: "Launch"});
            const {onSubmit} = renderForm({initialLongUrl: "https://example.com", initialKey: "k", initialTagIds: [tag.id], tags: [tag]});

            expect(screen.getByText(tag.name)).toBeInTheDocument();
            await user.click(getSubmitButton());

            expect(onSubmit).toHaveBeenCalledWith("https://example.com", DEFAULT_LINK_TITLE, "k", [tag.id], null, null, null);
        });

        it("selects tags on a dedicated screen and returns to the form on mobile", async () => {
            media.isDesktop = false;
            const user = userEvent.setup();
            const tag = createTag({id: "tag-2", name: "Promo"});
            const {onSubmit} = renderForm({initialLongUrl: "https://example.com", initialKey: "k", tags: [tag]});

            await user.click(screen.getByRole("button", {name: "Select tags"}));
            await user.click(await screen.findByRole("button", {name: tag.name}));
            await user.click(screen.getByRole("button", {name: "Back to form"}));
            await user.click(await screen.findByRole("button", {name: SUBMIT_LABEL}));

            expect(onSubmit).toHaveBeenCalledWith("https://example.com", DEFAULT_LINK_TITLE, "k", [tag.id], null, null, null);
        });

        it("creates a tag from the search text and selects it on mobile", async () => {
            media.isDesktop = false;
            const user = userEvent.setup();
            const createdTag = createTag({id: "tag-new", name: "Fresh"});
            routeFetchWithAuth({[API_ENDPOINTS.TAGS]: () => Response.json(createdTag)});
            const {onSubmit} = renderForm({initialLongUrl: "https://example.com", initialKey: "k"});

            await user.click(screen.getByRole("button", {name: "Select tags"}));
            await user.type(await screen.findByPlaceholderText("Search or create tags..."), "Fresh");
            await user.click(screen.getByRole("button", {name: /Create tag/}));
            await user.click(await screen.findByRole("button", {name: "Create"}));

            expect(onSubmit).toHaveBeenCalledWith("https://example.com", DEFAULT_LINK_TITLE, "k", [createdTag.id], null, null, null);
        });

        it("reports a failed tag creation on mobile", async () => {
            media.isDesktop = false;
            const user = userEvent.setup();
            routeFetchWithAuth({[API_ENDPOINTS.TAGS]: () => new Response("Tag exists", {status: 409})});
            renderForm();

            await user.click(screen.getByRole("button", {name: "Select tags"}));
            await user.type(await screen.findByPlaceholderText("Search or create tags..."), "Dup");
            await user.click(screen.getByRole("button", {name: /Create tag/}));

            expect(await screen.findByText(TAG_CREATE_FAILED_MESSAGE)).toBeInTheDocument();
        });
    });

    describe("tracker cleaning", () => {
        const TRACKED_URL = "https://example.com/page?utm_source=news";
        const CLEAN_URL = "https://example.com/page";

        function mockCleaner(): void {
            routeFetchWithAuth({
                [API_ENDPOINTS.USERS_ME_PREFERENCES]: mockPreferences(TRACKER_MODE.SUGGEST),
                [API_ENDPOINTS.URL_CLEANER]: () => Response.json({url: CLEAN_URL, removedParams: ["utm_source"], completeProviderSkipped: false}),
            });
        }

        it("suggests removing detected trackers and cleans the URL on request", async () => {
            const user = userEvent.setup();
            mockCleaner();
            renderForm({enableUrlCleaner: true});

            await user.type(getUrlInput(), TRACKED_URL);
            await user.click(await screen.findByRole("button", {name: "Clean trackers from URL"}));

            expect(getUrlInput()).toHaveValue(CLEAN_URL);
            expect(screen.getByText("1 tracker removed")).toBeInTheDocument();
        });

        it("lets the user keep a tracker while reviewing", async () => {
            const user = userEvent.setup();
            mockCleaner();
            renderForm({enableUrlCleaner: true});
            await user.type(getUrlInput(), TRACKED_URL);

            await user.click(await screen.findByRole("button", {name: "Review trackers"}));
            await user.click(await screen.findByRole("button", {name: /tracker utm_source=news/}));
            await user.click(screen.getByRole("button", {name: "Apply"}));

            await waitFor(() => expect(getUrlInput()).toHaveValue(TRACKED_URL));
            expect(screen.queryByText(/tracker removed/)).not.toBeInTheDocument();
        });

        it("removes trackers from the URL automatically in auto-clean mode", async () => {
            const user = userEvent.setup();
            routeFetchWithAuth({
                [API_ENDPOINTS.USERS_ME_PREFERENCES]: mockPreferences(TRACKER_MODE.AUTO_CLEAN),
                [API_ENDPOINTS.URL_CLEANER]: () => Response.json({url: CLEAN_URL, removedParams: ["utm_source"], completeProviderSkipped: false}),
            });
            renderForm({enableUrlCleaner: true});

            await user.type(getUrlInput(), TRACKED_URL);

            await waitFor(() => expect(getUrlInput()).toHaveValue(CLEAN_URL));
            expect(screen.getByText("1 tracker removed")).toBeInTheDocument();
        });

        it("never calls the cleaner when trackers are disabled", async () => {
            vi.useFakeTimers({shouldAdvanceTime: true});
            const user = userEvent.setup({advanceTimers: vi.advanceTimersByTime});
            routeFetchWithAuth({[API_ENDPOINTS.USERS_ME_PREFERENCES]: mockPreferences(TRACKER_MODE.DISABLED)});
            renderForm({enableUrlCleaner: true});

            await user.type(getUrlInput(), TRACKED_URL);
            await user.tab();
            await vi.advanceTimersByTimeAsync(URL_CLEANER_DEBOUNCE_MS);

            expect(vi.mocked(fetchWithAuth).mock.calls.some(([endpoint]) => endpoint === API_ENDPOINTS.URL_CLEANER)).toBe(false);
            expect(screen.queryByText(/trackers? detected/)).not.toBeInTheDocument();
        });
    });
});
