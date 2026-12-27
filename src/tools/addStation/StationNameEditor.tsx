import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Popover from "@mui/material/Popover";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import type { JSX } from "react/jsx-runtime";
import LabelAlignField from "../../components/LabelAlignField";
import { isValidStationName, type LabelAlign } from "../../model/station";

type StationNameEditorProps = {
    /** The name being edited; the popover is open while this is non-null. */
    name: string | null;
    /** Viewport position to anchor the popover at. */
    anchor: { x: number; y: number } | null;
    onChange: (name: string) => void;
    /** How the label is aligned against its cell. */
    align: LabelAlign | undefined;
    onAlignChange: (align: LabelAlign) => void;
    /** Called when the user confirms a valid name (Enter or the Next button). */
    onNext: () => void;
    /** Called when the user discards the station (Escape, click or right-click away, or the Cancel button). */
    onCancel: () => void;
};

/** Pop-up for a new station's name and label alignment. */
export default function StationNameEditor({
    name,
    anchor,
    onChange,
    align,
    onAlignChange,
    onNext,
    onCancel,
}: StationNameEditorProps): JSX.Element {
    const open = name !== null && anchor !== null;
    const valid = isValidStationName(name ?? "");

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
            {name !== null && (
                <Stack
                    spacing={2}
                    sx={{ p: 2, width: 260 }}
                    onKeyDown={(e) => {
                        // Enter confirms from anywhere in the pop-up, except on the
                        // buttons, which handle it as a click. Shift+Enter is left
                        // alone, for line breaks in the name.
                        if (e.key !== "Enter" || e.shiftKey) return;
                        if ((e.target as HTMLElement).closest("[data-action]")) return;
                        e.preventDefault();
                        if (valid) onNext();
                    }}
                >
                    <TextField
                        label="Station name"
                        size="small"
                        autoFocus
                        multiline
                        value={name}
                        helperText="Shift+Enter for a new line"
                        onChange={(e) => onChange(e.target.value)}
                    />
                    <LabelAlignField
                        align={align}
                        onChange={onAlignChange}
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
                            data-action="next"
                            disabled={!valid}
                            onClick={onNext}
                        >
                            Next
                        </Button>
                    </Box>
                </Stack>
            )}
        </Popover>
    );
}
