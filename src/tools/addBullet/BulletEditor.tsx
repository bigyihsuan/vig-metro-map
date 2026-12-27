import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Popover from "@mui/material/Popover";
import Stack from "@mui/material/Stack";
import type { ReactNode } from "react";
import type { JSX } from "react/jsx-runtime";
import BulletFields from "../../components/BulletFields";
import type { BulletAppearance } from "../../model/bullet";

type BulletEditorProps<B extends BulletAppearance> = {
    /** The bullet being edited; the popover is open while this is non-null. */
    bullet: B | null;
    /** Viewport position to anchor the popover at. */
    anchor: { x: number; y: number } | null;
    onChange: (bullet: B) => void;
    /** Called when the user confirms the bullet (Enter or the Add button). */
    onAdd: () => void;
    /** Called when the user discards the bullet (Escape, click or right-click away, or the Cancel button). */
    onCancel: () => void;
    /** Extra fields shown above the bullet's own, such as a station name. */
    children?: ReactNode;
    /** Text of the confirm button. Default "Add". */
    addLabel?: string;
    /** Blocks confirming, by Enter or the button, while true. */
    addDisabled?: boolean;
    /** Whether the symbol field takes focus on open. Default true; turn off when a child field does. */
    autoFocusSymbol?: boolean;
};

/** Pop-up for setting a bullet's symbol, color and shape. Edits apply live. */
export default function BulletEditor<B extends BulletAppearance>({
    bullet,
    anchor,
    onChange,
    onAdd,
    onCancel,
    children,
    addLabel = "Add",
    addDisabled = false,
    autoFocusSymbol = true,
}: BulletEditorProps<B>): JSX.Element {
    const open = bullet !== null && anchor !== null;

    return (
        <Popover
            open={open}
            onClose={onCancel}
            // Right-clicking outside the pop-up closes it, as clicking away does.
            // Inside it, the browser's menu stays, for copying and pasting.
            slotProps={{
                backdrop: {
                    onContextMenu: (e) => {
                        e.preventDefault();
                        onCancel();
                    },
                },
            }}
            anchorReference="anchorPosition"
            anchorPosition={anchor ? { left: anchor.x, top: anchor.y } : undefined}
            anchorOrigin={{ vertical: "top", horizontal: "left" }}
            transformOrigin={{ vertical: "top", horizontal: "left" }}
        >
            {bullet && (
                <Stack
                    spacing={2}
                    sx={{ p: 2, width: 260 }}
                    onKeyDown={(e) => {
                        // Enter adds the bullet from anywhere in the pop-up, except on
                        // the Cancel and Add buttons, which handle it as a click.
                        // Shift+Enter is left alone, for line breaks in multi-line fields.
                        if (e.key !== "Enter" || e.shiftKey) return;
                        if ((e.target as HTMLElement).closest("[data-action]")) return;
                        e.preventDefault();
                        if (!addDisabled) onAdd();
                    }}
                >
                    {children}

                    <BulletFields
                        bullet={bullet}
                        onChange={onChange}
                        autoFocusSymbol={autoFocusSymbol}
                    />

                    <Box sx={{ display: "flex", justifyContent: "flex-end", gap: 1 }}>
                        <Button
                            size="small"
                            data-action="cancel"
                            onClick={onCancel}
                        >
                            Cancel
                        </Button>
                        <Button
                            size="small"
                            variant="contained"
                            data-action="add"
                            disabled={addDisabled}
                            onClick={onAdd}
                        >
                            {addLabel}
                        </Button>
                    </Box>
                </Stack>
            )}
        </Popover>
    );
}
