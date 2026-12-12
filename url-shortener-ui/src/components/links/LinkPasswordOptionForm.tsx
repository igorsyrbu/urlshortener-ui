"use client";

import {useEffect, useState} from "react";
import {LinkOptionForm, type LinkOptionFormVariant} from "@/components/links/LinkOptionForm";
import {LinkPasswordInput} from "@/components/links/LinkPasswordInput";
import {FieldError} from "@/components/ui/field-error";
import {LINK_PASSWORD_COPY} from "@/lib/constants";
import {getLinkPasswordError} from "@/lib/link-password";
import {focusElementById} from "@/lib/utils";

interface LinkPasswordOptionFormProps {
    variant: LinkOptionFormVariant;
    inputId: string;
    /** The password the link has now; `null` while it is not protected. */
    savedPassword: string | null;
    onSave: (password: string) => void;
    onRemove: () => void;
    onCancel: () => void;
}

/** Sets, changes or removes the link's password. Only a valid password is handed back, so the link form never checks it. */
export function LinkPasswordOptionForm({variant, inputId, savedPassword, onSave, onRemove, onCancel}: LinkPasswordOptionFormProps) {
    const [password, setPassword] = useState(savedPassword ?? "");
    const [error, setError] = useState<string | null>(null);
    const hintId = `${inputId}-hint`;
    const errorId = `${inputId}-error`;

    useEffect(() => {
        focusElementById(inputId);
    }, [inputId]);

    const handleChange = (value: string) => {
        setPassword(value);
        if (error) setError(null);
    };

    const handleSave = () => {
        const validationError = getLinkPasswordError(password);
        if (validationError) {
            setError(validationError);
            focusElementById(inputId);
            return;
        }
        onSave(password);
    };

    return (
        <LinkOptionForm
            title={LINK_PASSWORD_COPY.FIELD_LABEL}
            variant={variant}
            canRemove={savedPassword !== null}
            screenRemoveLabel={LINK_PASSWORD_COPY.REMOVE}
            onSave={handleSave}
            onRemove={onRemove}
            onCancel={onCancel}
        >
            <div className="grid gap-2">
                <label htmlFor={inputId} className="sr-only">{LINK_PASSWORD_COPY.INPUT_LABEL}</label>
                <LinkPasswordInput
                    inputId={inputId}
                    value={password}
                    onChange={handleChange}
                    hasError={error !== null}
                    errorId={errorId}
                    canGenerate
                />
                {error ? (
                    <FieldError id={errorId} className="text-xs">{error}</FieldError>
                ) : (
                    <p id={hintId} className="text-xs text-muted-foreground">{LINK_PASSWORD_COPY.TOGGLE_HINT}</p>
                )}
            </div>
        </LinkOptionForm>
    );
}
