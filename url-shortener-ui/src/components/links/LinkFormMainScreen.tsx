"use client";

import React from "react";
import {ChevronDown} from "lucide-react";
import {Button} from "@/components/ui/button";
import {ButtonSpinner} from "@/components/ui/button-spinner";
import {DialogFooter} from "@/components/ui/dialog";
import {EnterKbd} from "@/components/ui/enter-kbd";
import {Input} from "@/components/ui/input";
import {CreateLinkUrlField} from "@/components/links/CreateLinkUrlField";
import {CreateLinkTitleField} from "@/components/links/CreateLinkTitleField";
import {LinkDescriptionField} from "@/components/links/LinkDescriptionField";
import {ShortLinkKeyField} from "@/components/links/ShortLinkKeyField";
import {LinkOptionsRow, type LinkOption} from "@/components/links/LinkOptionsRow";
import {TagSelect} from "@/components/links/TagSelect";
import {TagBadge} from "@/components/tags/TagBadge";
import type {LinkExpiration, TagItem} from "@/lib/types";
import type {UrlCleanerResponse} from "@/lib/api-types";
import type {GlowState} from "@/components/links/create-link-types";
import {cn} from "@/lib/utils";
import {LINK_FORM_FIELD_IDS} from "@/components/links/link-form-constants";

const {
    LONG_URL: LONG_URL_FIELD_ID,
    TITLE: TITLE_FIELD_ID,
    DESCRIPTION: DESCRIPTION_FIELD_ID,
    SHORT_LINK_KEY: SHORT_LINK_KEY_FIELD_ID,
} = LINK_FORM_FIELD_IDS;

interface FormScreenContentProps {
    title: string;
    isDesktop: boolean;
    longUrl: string;
    urlError: string | null;
    cleanerResult: UrlCleanerResponse | null;
    cleanedTrackerCount: number | null;
    titleText: string;
    descriptionText: string;
    glowState: GlowState;
    isLoadingTitle: boolean;
    canSuggestTitle: boolean;
    enableTitleSuggestion: boolean;
    keyValue: string;
    keyError: string | null;
    isKeyLoading: boolean;
    isKeyUnavailable: boolean;
    selectedTagIds: string[];
    tags: TagItem[];
    /** `null` while the link is not protected. */
    password: string | null;
    isPasswordLoading: boolean;
    expiration: LinkExpiration | null;
    isSubmitBlocked: boolean;
    onPasswordChange: (password: string | null) => void;
    onExpirationChange: (expiration: LinkExpiration | null) => void;
    onOpenOptionScreen: (option: LinkOption) => void;
    isSubmitting: boolean;
    submitLabel: string;
    submittingLabel: string;
    onCancel: () => void;
    onUrlChange: (value: string) => void;
    onUrlBlur: () => void;
    onCleanUrl: () => void;
    onReviewUrl: () => void;
    onTitleChange: (value: string) => void;
    onDescriptionChange: (value: string) => void;
    onSuggestTitle: () => void;
    onKeyChange: (value: string) => void;
    onKeyRandomize: () => void;
    onKeyBlur: () => void;
    onOpenTagScreen: () => void;
    onTagChange: (tagIds: string[]) => void;
    onSubmit: (e?: React.SyntheticEvent) => void;
}

export function FormScreenContent({
                                      title,
                                      isDesktop,
                                      longUrl,
                                      urlError,
                                      cleanerResult,
                                      cleanedTrackerCount,
                                      titleText,
                                      descriptionText,
                                      glowState,
                                      isLoadingTitle,
                                      canSuggestTitle,
                                      enableTitleSuggestion,
                                      keyValue,
                                      keyError,
                                      isKeyLoading,
                                      isKeyUnavailable,
                                      selectedTagIds,
                                      tags,
                                      password,
                                      isPasswordLoading,
                                      expiration,
                                      isSubmitBlocked,
                                      onPasswordChange,
                                      onExpirationChange,
                                      onOpenOptionScreen,
                                      isSubmitting,
                                      submitLabel,
                                      submittingLabel,
                                      onCancel,
                                      onUrlChange,
                                      onUrlBlur,
                                      onCleanUrl,
                                      onReviewUrl,
                                      onTitleChange,
                                      onDescriptionChange,
                                      onSuggestTitle,
                                      onKeyChange,
                                      onKeyRandomize,
                                      onKeyBlur,
                                      onOpenTagScreen,
                                      onTagChange,
                                      onSubmit,
                                  }: FormScreenContentProps) {
    return (
        <>
            {!isDesktop && (
                <h2 className="text-lg font-semibold mb-4 text-foreground text-center">{title}</h2>
            )}

            <form onSubmit={onSubmit} className="grid gap-4">
                <CreateLinkUrlField
                    inputId={LONG_URL_FIELD_ID}
                    value={longUrl}
                    urlError={urlError}
                    cleanerResult={cleanerResult}
                    cleanedTrackerCount={cleanedTrackerCount}
                    onChange={onUrlChange}
                    onBlur={onUrlBlur}
                    onClean={onCleanUrl}
                    onReview={onReviewUrl}
                />
                <ShortLinkKeyField
                    inputId={SHORT_LINK_KEY_FIELD_ID}
                    value={keyValue}
                    error={keyError}
                    isLoading={isKeyLoading}
                    onChange={onKeyChange}
                    onRandomize={onKeyRandomize}
                    onBlur={onKeyBlur}
                />
                {enableTitleSuggestion ? (
                    <CreateLinkTitleField
                        inputId={TITLE_FIELD_ID}
                        value={titleText}
                        glowState={glowState}
                        isLoadingTitle={isLoadingTitle}
                        canSuggestTitle={canSuggestTitle}
                        onChange={onTitleChange}
                        onSuggestTitle={onSuggestTitle}
                    />
                ) : (
                    <div className="grid gap-2">
                        <label htmlFor={TITLE_FIELD_ID} className="text-sm font-medium">Title</label>
                        <Input
                            id={TITLE_FIELD_ID}
                            placeholder="e.g. Marketing Campaign Q4"
                            value={titleText}
                            onChange={(e) => onTitleChange(e.target.value)}
                        />
                    </div>
                )}
                <LinkDescriptionField
                    inputId={DESCRIPTION_FIELD_ID}
                    value={descriptionText}
                    onChange={onDescriptionChange}
                />
                <div className="grid gap-2">
                    <label className="text-sm font-medium">Tags</label>
                    {isDesktop ? (
                        <TagSelect
                            selectedTagIds={selectedTagIds}
                            onChange={onTagChange}
                        />
                    ) : (
                        <button
                            type="button"
                            onClick={onOpenTagScreen}
                            className={cn(
                                "relative flex w-full items-center gap-2 rounded-lg border-[0.5px] border-border bg-background px-3 py-2 text-sm text-left transition-colors",
                                "hover:border-muted-foreground/30",
                                "outline-hidden focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px]",
                            )}
                        >
                            <div className="flex-1 flex flex-wrap items-center gap-1.5 min-w-0">
                                {selectedTagIds.length === 0 ? (
                                    <span className="text-muted-foreground">Select tags</span>
                                ) : (
                                    selectedTagIds
                                        .map((id) => tags.find((t) => t.id === id))
                                        .filter((t): t is TagItem => t !== undefined)
                                        .slice(0, 4)
                                        .map((t) => (
                                            <TagBadge key={t.id} tag={t} showIcon={false}/>
                                        ))
                                )}
                                {selectedTagIds.length > 4 && (
                                    <span className="text-xs text-muted-foreground">
                                        +{selectedTagIds.length - 4}
                                    </span>
                                )}
                            </div>
                            <ChevronDown className="size-4 shrink-0 text-muted-foreground"/>
                        </button>
                    )}
                </div>
                <LinkOptionsRow
                    isDesktop={isDesktop}
                    password={password}
                    isPasswordLoading={isPasswordLoading}
                    expiration={expiration}
                    onPasswordChange={onPasswordChange}
                    onExpirationChange={onExpirationChange}
                    onOpenScreen={onOpenOptionScreen}
                />
                <DialogFooter className="pt-2 gap-2 sm:gap-2">
                    <Button
                        type="button"
                        variant="ghost"
                        onClick={onCancel}
                        disabled={isSubmitting}
                        className={cn(!isDesktop && "w-full")}
                    >
                        Cancel
                    </Button>
                    <Button
                        type="submit"
                        disabled={isSubmitting || isSubmitBlocked || !longUrl.trim() || isKeyUnavailable}
                        className={cn(
                            "bg-primary text-primary-foreground hover:bg-primary/90",
                            !isDesktop && "w-full"
                        )}
                    >
                        {isSubmitting ? (
                            <>
                                <ButtonSpinner className="text-primary-foreground"/>
                                {submittingLabel}
                            </>
                        ) : (
                            <>
                                {submitLabel}
                                {isDesktop && <EnterKbd/>}
                            </>
                        )}
                    </Button>
                </DialogFooter>
            </form>
        </>
    );
}
