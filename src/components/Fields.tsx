import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import type { KeyboardEvent, ReactNode } from "react";
import type { JSX } from "react/jsx-runtime";

type FieldsProps = {
    children: ReactNode;
    onDone: () => void;
    /** Blocks Enter from closing while true. */
    doneDisabled?: boolean;
};

/** Lays out a sidebar dialog's fields; Enter anywhere in them, except on a link, calls `onDone`. */
export default function Fields({ children, onDone, doneDisabled = false }: FieldsProps): JSX.Element {
    const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
        // Shift+Enter is left alone, for line breaks in multi-line fields.
        if (e.key !== "Enter" || e.shiftKey) return;
        if ((e.target as HTMLElement).closest("[data-action]")) return;
        e.preventDefault();
        if (!doneDisabled) onDone();
    };

    return (
        <Stack
            spacing={2}
            sx={{ p: 2 }}
            onKeyDown={onKeyDown}
        >
            {children}
            <Button
                variant="contained"
                size="small"
                onClick={onDone}
                sx={{ alignSelf: "flex-end" }}
            >
                Done
            </Button>
        </Stack>
    );
}
