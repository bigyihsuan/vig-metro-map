import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Popover from "@mui/material/Popover";
import Stack from "@mui/material/Stack";
import type { JSX } from "react/jsx-runtime";
import ColorField from "../../components/ColorField";
import type { Line } from "../../model/line";

type LineEditorProps = {
    /** The line being added; the popover is open while this is non-null. */
    line: Line | null;
    /** Viewport position to anchor the popover at. */
    anchor: { x: number; y: number } | null;
    onChange: (line: Line) => void;
    /** Called when the user accepts the line (Enter or the Add button). */
    onAdd: () => void;
    /** Called when the user discards the line (Escape, click or right-click away, or the Cancel button). */
    onCancel: () => void;
};

/** Pop-up for setting a new line's color. Edits apply live. */
export default function LineEditor({ line, anchor, onChange, onAdd, onCancel }: LineEditorProps): JSX.Element {
    return (
        <Popover
            open={line !== null && anchor !== null}
            onClose={onCancel}
            // Right-clicking outside the pop-up closes it, as clicking away does.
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
            transformOrigin={{ vertical: "top", horizontal: "left" }}>
            {line && (
                <Stack
                    spacing={2}
                    sx={{ p: 2, width: 260 }}
                    onKeyDown={(e) => {
                        // Enter adds the line from anywhere in the pop-up, except on
                        // the Cancel and Add buttons, which handle it as a click.
                        if (e.key !== "Enter") return;
                        if ((e.target as HTMLElement).closest("[data-action]")) return;
                        e.preventDefault();
                        onAdd();
                    }}>
                    <ColorField
                        color={line.color}
                        onChange={(color) => onChange({ ...line, color })}
                    />
                    <Box sx={{ display: "flex", justifyContent: "flex-end", gap: 1 }}>
                        <Button
                            size="small"
                            data-action="cancel"
                            onClick={onCancel}>
                            Cancel
                        </Button>
                        <Button
                            size="small"
                            variant="contained"
                            data-action="add"
                            // Focused on open, so Enter accepts the color right away.
                            autoFocus
                            onClick={onAdd}>
                            Add
                        </Button>
                    </Box>
                </Stack>
            )}
        </Popover>
    );
}
