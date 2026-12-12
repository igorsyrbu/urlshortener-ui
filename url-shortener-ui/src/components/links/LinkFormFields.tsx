"use client";

import React, {useCallback, useEffect, useRef, useState} from "react";
import {AnimatePresence, MotionConfig, motion} from "framer-motion";
import {generateTitleFromHostname, focusElementById} from "@/lib/utils";
import {getDomain, getShortKeyValidationError, isValidUrl, normalizeUrl} from "@/lib/url-utils";
import {
    DEFAULT_LINK_TITLE,
    GLOW_FADE_DELAY_MS,
    KEY_AVAILABILITY_CHECK_DEBOUNCE_MS,
    SHORT_KEY_TAKEN_MESSAGE,
    TRACKER_MODE,
    URL_CLEANER_SUCCESS_DURATION_MS,
    LINK_DESCRIPTION_MAX_LENGTH,
} from "@/lib/constants";
import {consumePrefetchedRandomKey, peekPrefetchedRandomKey, takeRandomKey} from "@/lib/random-key";
import {useIsDesktop} from "@/lib/hooks/useMediaQuery";
import {useDebounce} from "@/lib/hooks/useDebounce";
import {useUrlCleaner} from "@/lib/hooks/useUrlCleaner";
import {useOnValueChange} from "@/lib/hooks/useOnValueChange";
import {useAllTags} from "@/lib/hooks/useAllTags";
import {usePreferencesStore} from "@/lib/store/preferences";
import {useCreateTagFromSearch} from "@/lib/hooks/useCreateTagFromSearch";
import type {GlowState, LinkFormSubmit} from "@/components/links/create-link-types";
import {fetchLongUrlSuggestion, isShortKeyTaken, ShortKeyConflictError, type LongUrlSuggestion} from "@/lib/links-api";
import {FormScreenContent} from "@/components/links/LinkFormMainScreen";
import {TagsScreenContent} from "@/components/links/LinkFormTagsScreen";
import {TrackerReviewScreen} from "@/components/links/TrackerReviewScreen";
import {LinkPasswordOptionForm} from "@/components/links/LinkPasswordOptionForm";
import {LinkExpirationOptionForm} from "@/components/links/LinkExpirationOptionForm";
import type {LinkOption} from "@/components/links/LinkOptionsRow";
import type {LinkExpiration} from "@/lib/types";
import {searchTags} from "@/lib/tag-search";
import {logger} from "@/lib/logger";
import {withPending} from "@/lib/async-utils";
import {buildFinalUrl, buildTrackerEntries} from "@/lib/url-cleaner-utils";
import {LINK_FORM_FIELD_IDS} from "@/components/links/link-form-constants";

interface LinkFormFieldsProps {
    title: string;
    initialLongUrl?: string;
    initialTitle?: string;
    initialDescription?: string;
    initialTagIds?: string[];
    initialKey?: string;
    /** The link's current password; `null` or absent for an unprotected link. */
    initialPassword?: string | null;
    /** The password has not arrived yet: the switch starts on with a placeholder box when the link is protected. */
    isPasswordLoading?: boolean;
    /** The link's current expiration; `null` or absent when it never expires. */
    initialExpiration?: LinkExpiration | null;
    /** Saving waits (the rest of the link is still loading). */
    isSubmitBlocked?: boolean;
    autoGenerateKey?: boolean;
    onSubmit: LinkFormSubmit;
    submitLabel: string;
    submittingLabel: string;
    onCancel: () => void;
    enableTitleSuggestion?: boolean;
    enableUrlCleaner?: boolean;
}

const EMPTY_TAG_IDS: string[] = [];

function resolveLinkTitle(value: string): string {
    const trimmed = value.trim();
    return trimmed ? trimmed : DEFAULT_LINK_TITLE;
}

const NO_SUGGESTION: LongUrlSuggestion = {title: null, description: null};

/** The page title and description of `longUrl` reported by the backend; a failure gives neither. */
async function requestLongUrlSuggestion(longUrl: string): Promise<LongUrlSuggestion> {
    try {
        return await fetchLongUrlSuggestion(longUrl);
    } catch {
        return NO_SUGGESTION;
    }
}

/** Whether the key is taken, or `null` (a failure is logged) when the server gave no usable answer. */
async function checkShortKeyTaken(key: string): Promise<boolean | null> {
    try {
        return await isShortKeyTaken(key);
    } catch (err) {
        logger.error("Error checking short link key availability", err);
        return null;
    }
}

const slideVariants = {
    enter: (direction: number) => ({
        x: direction > 0 ? "100%" : "-100%",
        opacity: 0
    }),
    center: {
        x: 0,
        opacity: 1
    },
    exit: (direction: number) => ({
        x: direction < 0 ? "100%" : "-100%",
        opacity: 0
    })
};

export function LinkFormFields({
                                   title,
                                   initialLongUrl = "",
                                   initialTitle = "",
                                   initialDescription = "",
                                   initialTagIds = EMPTY_TAG_IDS,
                                   initialKey = "",
                                   initialPassword = null,
                                   isPasswordLoading = false,
                                   initialExpiration = null,
                                   isSubmitBlocked = false,
                                   autoGenerateKey = false,
                                   onSubmit,
                                   submitLabel,
                                   submittingLabel,
                                   onCancel,
                                   enableTitleSuggestion = false,
                                   enableUrlCleaner = false,
                               }: LinkFormFieldsProps) {
    const isDesktop = useIsDesktop();
    const [activeScreen, setActiveScreen] = useState<"form" | "tags" | "review" | LinkOption>("form");
    const [slideDirection, setSlideDirection] = useState<1 | -1>(-1);

    const [longUrl, setLongUrl] = useState(initialLongUrl);
    const [urlError, setUrlError] = useState<string | null>(null);
    const [titleText, setTitleText] = useState(initialTitle);
    const [descriptionText, setDescriptionText] = useState(initialDescription);
    const [prefetchedKey] = useState(() => (autoGenerateKey && initialKey === "" ? peekPrefetchedRandomKey() : null));
    const [key, setKey] = useState(initialKey || (prefetchedKey ?? ""));
    const [keyError, setKeyError] = useState<string | null>(null);
    const [isKeyLoading, setIsKeyLoading] = useState(false);
    const [selectedTagIds, setSelectedTagIds] = useState<string[]>(initialTagIds);
    const [password, setPassword] = useState<string | null>(initialPassword);
    const [expiration, setExpiration] = useState<LinkExpiration | null>(initialExpiration);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isLoadingTitle, setIsLoadingTitle] = useState(false);
    const [glowState, setGlowState] = useState<GlowState>("idle");

    const hasUserEditedKeyRef = useRef(false);
    const pendingKeyRequestRef = useRef<Promise<string | null> | null>(null);

    const {tags, isLoading: tagsLoading} = useAllTags();
    const [tagSearch, setTagSearch] = useState("");
    const {
        isCreatingTag: createTagLoading,
        createTagError: tagError,
        createTagFromSearch,
    } = useCreateTagFromSearch();
    const [cleanedTrackerCount, setCleanedTrackerCount] = useState<number | null>(null);
    const [keptTrackers, setKeptTrackers] = useState<Set<string>>(new Set());
    const [appliedUrl, setAppliedUrl] = useState<string | null>(null);

    const trackerMode = usePreferencesStore((state) => state.trackerMode);

    useEffect(() => {
        void usePreferencesStore.getState().fetchPreferences();
    }, []);

    const shouldEnableCleaner =
        Boolean(enableUrlCleaner) &&
        (trackerMode === TRACKER_MODE.SUGGEST || trackerMode === TRACKER_MODE.AUTO_CLEAN) &&
        !urlError &&
        longUrl !== appliedUrl;
    const { result: cleanerResult } = useUrlCleaner({
        enabled: shouldEnableCleaner,
        url: longUrl,
    });

    const {matchingTags: filteredTags, canCreateTag: showCreateOption} = searchTags(tags, tagSearch);

    useEffect(() => {
        if (!hasUserEditedKeyRef.current) {
            setKey(initialKey || (prefetchedKey ?? ""));
            setKeyError(null);
        }
    }, [initialKey, prefetchedKey]);

    useEffect(() => {
        if (cleanedTrackerCount === null) return;
        const timer = setTimeout(() => setCleanedTrackerCount(null), URL_CLEANER_SUCCESS_DURATION_MS);
        return () => clearTimeout(timer);
    }, [cleanedTrackerCount]);

    const fetchRandomKey = useCallback(async (force: boolean): Promise<string | null> => {
        if (pendingKeyRequestRef.current) {
            return pendingKeyRequestRef.current;
        }

        const request = (async () => {
            const randomKey = await takeRandomKey();
            if (randomKey === null) {
                if (!hasUserEditedKeyRef.current) {
                    setKeyError("Failed to generate a random key. Please type one manually.");
                }
                return null;
            }

            const shouldApplyKey = force || !hasUserEditedKeyRef.current;
            if (!shouldApplyKey) {
                return null;
            }

            setKey(randomKey);
            setKeyError(null);
            return randomKey;
        })();

        setIsKeyLoading(true);
        pendingKeyRequestRef.current = request;

        const result = await request;

        setIsKeyLoading(false);
        pendingKeyRequestRef.current = null;
        return result;
    }, []);

    useEffect(() => {
        if (!autoGenerateKey) return;
        if (prefetchedKey !== null) {
            consumePrefetchedRandomKey(prefetchedKey);
            return;
        }
        void fetchRandomKey(false);
    }, [autoGenerateKey, fetchRandomKey, prefetchedKey]);

    const debouncedKey = useDebounce(key, KEY_AVAILABILITY_CHECK_DEBOUNCE_MS);

    useEffect(() => {
        const trimmedKey = debouncedKey.trim();
        const trimmedInitialKey = initialKey.trim();
        const isExistingKey =
            trimmedInitialKey !== ""
            && trimmedKey.toLowerCase() === trimmedInitialKey.toLowerCase();

        const shouldSkipCheck =
            !hasUserEditedKeyRef.current ||
            trimmedKey === "" ||
            getShortKeyValidationError(trimmedKey) !== null ||
            isExistingKey;

        if (shouldSkipCheck) {
            return;
        }

        let cancelled = false;

        const checkAvailability = async () => {
            const isTaken = await checkShortKeyTaken(trimmedKey);
            if (cancelled || isTaken === null) return;
            setKeyError(isTaken ? SHORT_KEY_TAKEN_MESSAGE : null);
        };

        void checkAvailability();

        return () => {
            cancelled = true;
        };
    }, [debouncedKey, initialKey]);

    const trackerEntries = React.useMemo(
        () => (cleanerResult ? buildTrackerEntries(longUrl, cleanerResult.removedParams) : []),
        [longUrl, cleanerResult],
    );

    const displayCleanerResult =
        trackerMode !== TRACKER_MODE.SUGGEST || (appliedUrl !== null && longUrl === appliedUrl) ? null : cleanerResult;

    useOnValueChange(cleanerResult, (result) => {
        if (trackerMode !== TRACKER_MODE.AUTO_CLEAN) return;
        if (!result) return;
        if (appliedUrl !== null && longUrl === appliedUrl) return;
        if (result.url === longUrl) return;
        const removedCount = result.removedParams.length;
        if (removedCount === 0) return;

        setLongUrl(result.url);
        setAppliedUrl(result.url);
        setCleanedTrackerCount(removedCount);
        setUrlError(null);
        if (activeScreen === "review") {
            setSlideDirection(-1);
            setActiveScreen("form");
        }
    });

    const handleUrlChange = (value: string) => {
        setLongUrl(value);
        if (urlError) setUrlError(null);
        if (cleanedTrackerCount !== null) setCleanedTrackerCount(null);
        if (appliedUrl !== null) setAppliedUrl(null);
        if (activeScreen === "review") {
            setSlideDirection(-1);
            setActiveScreen("form");
        }
    };

    const handleCleanUrl = () => {
        if (!cleanerResult) return;
        const removedCount = cleanerResult.removedParams.length;
        setLongUrl(cleanerResult.url);
        setAppliedUrl(cleanerResult.url);
        setCleanedTrackerCount(removedCount);
        setUrlError(null);
    };

    const handleReviewUrl = () => {
        if (!cleanerResult) return;
        setKeptTrackers(new Set());
        setSlideDirection(1);
        setActiveScreen("review");
    };

    const handleToggleTracker = (key: string) => {
        setKeptTrackers((prev) => {
            const next = new Set(prev);
            if (next.has(key)) {
                next.delete(key);
            } else {
                next.add(key);
            }
            return next;
        });
    };

    const handleBackReview = () => {
        setSlideDirection(-1);
        setActiveScreen("form");
    };

    const handleApplyReview = () => {
        if (!cleanerResult) {
            setSlideDirection(-1);
            setActiveScreen("form");
            return;
        }
        const finalUrl = buildFinalUrl(longUrl, cleanerResult.url, trackerEntries, keptTrackers);
        const removedCount = trackerEntries.length - keptTrackers.size;
        setLongUrl(finalUrl);
        setAppliedUrl(finalUrl);
        if (removedCount > 0) {
            setCleanedTrackerCount(removedCount);
        } else {
            setCleanedTrackerCount(null);
        }
        setUrlError(null);
        setSlideDirection(-1);
        setActiveScreen("form");
    };

    const handleUrlBlur = () => {
        if (!longUrl) {
            setUrlError(null);
            return;
        }
        const normalized = normalizeUrl(longUrl);
        if (normalized !== longUrl) {
            setLongUrl(normalized);
        }
        if (!isValidUrl(normalized)) {
            setUrlError("Please enter a valid URL (e.g. https://example.com)");
        } else {
            setUrlError(null);
        }
    };

    const handleKeyChange = (value: string) => {
        hasUserEditedKeyRef.current = true;
        setKey(value);
        setKeyError(getShortKeyValidationError(value));
    };

    const handleKeyBlur = () => {
        if (key.trim() !== "" || isKeyLoading || pendingKeyRequestRef.current) return;
        setKeyError(null);
        hasUserEditedKeyRef.current = false;
        void fetchRandomKey(true);
    };

    const handleRandomizeKey = () => {
        hasUserEditedKeyRef.current = false;
        void fetchRandomKey(true);
    };

    const applyGlowFeedback = () => {
        setGlowState("filled");
        setTimeout(() => setGlowState("idle"), GLOW_FADE_DELAY_MS);
    };

    const setTitleFromHostname = (url: string) => {
        try {
            const hostname = getDomain(url);
            setTitleText(generateTitleFromHostname(hostname));
            applyGlowFeedback();
        } catch {
            setGlowState("idle");
        }
    };

    const fetchTitle = async () => {
        if (!longUrl) return;
        setGlowState("loading");
        await withPending(setIsLoadingTitle, async () => {
            const suggestion = await requestLongUrlSuggestion(longUrl);
            if (suggestion.description !== null) {
                const pageDescription = suggestion.description.slice(0, LINK_DESCRIPTION_MAX_LENGTH);
                setDescriptionText((current) => (current.trim() ? current : pageDescription));
            }
            if (suggestion.title === null) {
                setTitleFromHostname(longUrl);
                return;
            }
            setTitleText(suggestion.title);
            applyGlowFeedback();
        });
    };

    const handleSubmit = async (e?: React.SyntheticEvent) => {
        if (e) e.preventDefault();
        if (isSubmitBlocked) return;
        const normalized = normalizeUrl(longUrl);
        if (normalized !== longUrl) {
            setLongUrl(normalized);
        }
        if (!isValidUrl(normalized)) {
            setUrlError("Please enter a valid URL (e.g. https://example.com)");
            setSlideDirection(-1);
            setActiveScreen("form");
            focusElementById(LINK_FORM_FIELD_IDS.LONG_URL);
            return;
        }

        let resolvedKey = key.trim();
        if (pendingKeyRequestRef.current) {
            setIsSubmitting(true);
            resolvedKey = (await pendingKeyRequestRef.current) ?? resolvedKey;
        }

        if (!resolvedKey) {
            setKeyError("Key is required.");
            setIsSubmitting(false);
            focusElementById(LINK_FORM_FIELD_IDS.SHORT_LINK_KEY);
            return;
        }

        const keyValidationError = getShortKeyValidationError(resolvedKey);
        if (keyValidationError) {
            setKeyError(keyValidationError);
            setIsSubmitting(false);
            focusElementById(LINK_FORM_FIELD_IDS.SHORT_LINK_KEY);
            return;
        }

        const submittedDescription = descriptionText.trim() || null;
        setIsSubmitting(true);
        try {
            const resolvedTitle = resolveLinkTitle(titleText);
            await onSubmit(normalized, resolvedTitle, resolvedKey, selectedTagIds, password, submittedDescription, expiration);
        } catch (err) {
            if (err instanceof ShortKeyConflictError) {
                setKeyError(err.message);
                setSlideDirection(-1);
                setActiveScreen("form");
                focusElementById(LINK_FORM_FIELD_IDS.SHORT_LINK_KEY);
            }
            setIsSubmitting(false);
        }
    };

    const takeInitialPassword = () => setPassword(initialPassword);
    // The password arrives after the form is up: take it in place, so nothing else the user typed is reset.
    useOnValueChange(initialPassword, takeInitialPassword);
    useOnValueChange(isPasswordLoading, (isStillLoading) => {
        if (!isStillLoading) takeInitialPassword();
    });

    const showScreen = (screen: typeof activeScreen, direction: 1 | -1) => {
        setSlideDirection(direction);
        setActiveScreen(screen);
    };
    const backToForm = () => showScreen("form", -1);

    const handleOptionScreenPassword = (value: string | null) => {
        setPassword(value);
        backToForm();
    };

    const handleOptionScreenExpiration = (value: LinkExpiration | null) => {
        setExpiration(value);
        backToForm();
    };

    const handleCreateTag = async () => {
        const createdTagId = await createTagFromSearch(tagSearch);
        if (createdTagId === null) return;
        setSelectedTagIds((prev) => [...prev, createdTagId]);
        setTagSearch("");
    };

    const handleToggleTag = (tagId: string) => {
        setSelectedTagIds((prev) =>
            prev.includes(tagId) ? prev.filter((id) => id !== tagId) : [...prev, tagId]
        );
    };

    const canSuggestTitle = Boolean(longUrl) && !urlError;

    return (
        <MotionConfig reducedMotion="user">
        <div className="overflow-hidden w-full relative">
            <AnimatePresence mode="wait" initial={false} custom={slideDirection}>
                {activeScreen === "form" ? (
                    <motion.div
                        key="form"
                        custom={slideDirection}
                        variants={slideVariants}
                        initial="enter"
                        animate="center"
                        exit="exit"
                        transition={{duration: 0.2, ease: "easeInOut"}}
                        className="w-full"
                    >
                        <FormScreenContent
                            title={title}
                            isDesktop={isDesktop}
                            longUrl={longUrl}
                            urlError={urlError}
                            cleanerResult={displayCleanerResult}
                            cleanedTrackerCount={cleanedTrackerCount}
                            titleText={titleText}
                            glowState={glowState}
                            isLoadingTitle={isLoadingTitle}
                            canSuggestTitle={canSuggestTitle}
                            enableTitleSuggestion={enableTitleSuggestion}
                            keyValue={key}
                            keyError={keyError}
                            isKeyLoading={isKeyLoading}
                            isKeyUnavailable={keyError === SHORT_KEY_TAKEN_MESSAGE}
                            selectedTagIds={selectedTagIds}
                            tags={tags}
                            password={password}
                            isPasswordLoading={isPasswordLoading}
                            expiration={expiration}
                            isSubmitBlocked={isSubmitBlocked}
                            onPasswordChange={setPassword}
                            onExpirationChange={setExpiration}
                            onOpenOptionScreen={(option) => showScreen(option, 1)}
                            isSubmitting={isSubmitting}
                            submitLabel={submitLabel}
                            submittingLabel={submittingLabel}
                            onCancel={onCancel}
                            onUrlChange={handleUrlChange}
                            onUrlBlur={handleUrlBlur}
                            onCleanUrl={handleCleanUrl}
                            onReviewUrl={handleReviewUrl}
                            onTitleChange={setTitleText}
                            descriptionText={descriptionText}
                            onDescriptionChange={setDescriptionText}
                            onSuggestTitle={fetchTitle}
                            onKeyChange={handleKeyChange}
                            onKeyRandomize={handleRandomizeKey}
                            onKeyBlur={handleKeyBlur}
                            onOpenTagScreen={() => {
                                setSlideDirection(1);
                                setActiveScreen("tags");
                            }}
                            onTagChange={setSelectedTagIds}
                            onSubmit={handleSubmit}
                        />
                    </motion.div>
                ) : activeScreen === "tags" ? (
                    <motion.div
                        key="tags"
                        custom={slideDirection}
                        variants={slideVariants}
                        initial="enter"
                        animate="center"
                        exit="exit"
                        transition={{duration: 0.2, ease: "easeInOut"}}
                        className="w-full"
                    >
                        <TagsScreenContent
                            tagSearch={tagSearch}
                            onTagSearchChange={setTagSearch}
                            onCreateTag={handleCreateTag}
                            createTagLoading={createTagLoading}
                            tags={tags}
                            tagsLoading={tagsLoading}
                            filteredTags={filteredTags}
                            showCreateOption={showCreateOption}
                            selectedTagIds={selectedTagIds}
                            onToggleTag={handleToggleTag}
                            tagError={tagError}
                            isSubmitting={isSubmitting}
                            hasKeyError={!!keyError}
                            longUrl={longUrl}
                            submitLabel={submitLabel}
                            submittingLabel={submittingLabel}
                            onBack={() => {
                                setSlideDirection(-1);
                                setActiveScreen("form");
                            }}
                            onSubmit={handleSubmit}
                            onCancel={onCancel}
                        />
                    </motion.div>
                ) : activeScreen === "password" ? (
                    <motion.div
                        key="password"
                        custom={slideDirection}
                        variants={slideVariants}
                        initial="enter"
                        animate="center"
                        exit="exit"
                        transition={{duration: 0.2, ease: "easeInOut"}}
                        className="w-full"
                    >
                        <LinkPasswordOptionForm
                            variant="screen"
                            inputId={LINK_FORM_FIELD_IDS.PASSWORD}
                            savedPassword={password}
                            onSave={handleOptionScreenPassword}
                            onRemove={() => handleOptionScreenPassword(null)}
                            onCancel={backToForm}
                        />
                    </motion.div>
                ) : activeScreen === "expiration" ? (
                    <motion.div
                        key="expiration"
                        custom={slideDirection}
                        variants={slideVariants}
                        initial="enter"
                        animate="center"
                        exit="exit"
                        transition={{duration: 0.2, ease: "easeInOut"}}
                        className="w-full"
                    >
                        <LinkExpirationOptionForm
                            variant="screen"
                            dateInputId={LINK_FORM_FIELD_IDS.EXPIRATION_DATE}
                            urlInputId={LINK_FORM_FIELD_IDS.EXPIRATION_URL}
                            savedExpiration={expiration}
                            onSave={handleOptionScreenExpiration}
                            onRemove={() => handleOptionScreenExpiration(null)}
                            onCancel={backToForm}
                        />
                    </motion.div>
                ) : (
                    <motion.div
                        key="review"
                        custom={slideDirection}
                        variants={slideVariants}
                        initial="enter"
                        animate="center"
                        exit="exit"
                        transition={{duration: 0.2, ease: "easeInOut"}}
                        className="w-full"
                    >
                        <TrackerReviewScreen
                            cleanedUrl={cleanerResult?.url ?? longUrl}
                            entries={trackerEntries}
                            kept={keptTrackers}
                            onToggle={handleToggleTracker}
                            onBack={handleBackReview}
                            onApply={handleApplyReview}
                        />
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
        </MotionConfig>
    );
}
