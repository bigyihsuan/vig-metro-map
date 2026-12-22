import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Popover from "@mui/material/Popover";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import ToggleButton from "@mui/material/ToggleButton";
import ToggleButtonGroup from "@mui/material/ToggleButtonGroup";
import Typography from "@mui/material/Typography";
import type { ReactNode } from "react";
import type { JSX } from "react/jsx-runtime";
import { Color, NYCT } from "../../colors";
import { U_PX } from "../../constants";
import BulletView from "../../components/Bullet";
import { BulletShape, bulletOutlineColor, isValidSymbol, type Bullet } from "../../model/bullet";

/** Colors offered in the editor, in display order. */
const PALETTE: readonly { name: string; value: string }[] = [
    { name: "BLACK", value: Color.BLACK },
    { name: "WHITE", value: Color.WHITE },
    { name: "LIGHT_GRAY", value: Color.LIGHT_GRAY },
    ...Object.entries(NYCT)
        .filter(([name]) => name !== "LIGHT_GRAY")
        .map(([name, value]) => ({ name, value })),
];

const SWATCH_PX = 28;
/** Size of the bullet preview in each shape button. */
const SHAPE_PREVIEW_PX = 20;

const SHAPES: readonly { shape: BulletShape; label: string }[] = [
    { shape: BulletShape.CIRCLE, label: "Circle" },
    { shape: BulletShape.DIAMOND, label: "Diamond" },
];

/** The bullet as it would look with the given shape, drawn at the origin. */
function ShapePreview({ bullet, shape }: { bullet: Bullet; shape: BulletShape }): JSX.Element {
    return (
        <svg
            width={SHAPE_PREVIEW_PX}
            height={SHAPE_PREVIEW_PX}
            viewBox={`${-U_PX / 2} ${-U_PX / 2} ${U_PX} ${U_PX}`}
            aria-hidden
            style={{ flexShrink: 0 }}
        >
            <BulletView bullet={{ ...bullet, shape, point: { x: 0, y: 0 } }} />
        </svg>
    );
}

type BulletEditorProps = {
    /** The bullet being edited; the popover is open while this is non-null. */
    bullet: Bullet | null;
    /** Viewport position to anchor the popover at. */
    anchor: { x: number; y: number } | null;
    onChange: (bullet: Bullet) => void;
    /** Called when the user confirms the bullet (Enter or the Add button). */
    onAdd: () => void;
    /** Called when the user discards the bullet (Escape, click away or the Cancel button). */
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
export default function BulletEditor({
    bullet,
    anchor,
    onChange,
    onAdd,
    onCancel,
    children,
    addLabel = "Add",
    addDisabled = false,
    autoFocusSymbol = true,
}: BulletEditorProps): JSX.Element {
    const open = bullet !== null && anchor !== null;

    return (
        <Popover
            open={open}
            onClose={onCancel}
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

                    <TextField
                        label="Symbol"
                        size="small"
                        autoFocus={autoFocusSymbol}
                        value={bullet.symbol}
                        helperText="One character, or empty"
                        onChange={(e) => {
                            if (isValidSymbol(e.target.value)) {
                                onChange({ ...bullet, symbol: e.target.value });
                            }
                        }}
                    />

                    <Box>
                        <Typography variant="caption" color="text.secondary" component="div">
                            Color
                        </Typography>
                        <Box
                            role="radiogroup"
                            aria-label="Color"
                            sx={{ display: "flex", flexWrap: "wrap", gap: 0.75, mt: 0.5 }}
                        >
                            {PALETTE.map(({ name, value }) => {
                                const selected = bullet.color.toLowerCase() === value;
                                return (
                                    <Box
                                        key={value}
                                        component="button"
                                        type="button"
                                        role="radio"
                                        aria-checked={selected}
                                        aria-label={name.replace("_", " ").toLowerCase()}
                                        title={name}
                                        onClick={() => onChange({ ...bullet, color: value })}
                                        sx={{
                                            width: SWATCH_PX,
                                            height: SWATCH_PX,
                                            p: 0,
                                            borderRadius: "50%",
                                            cursor: "pointer",
                                            bgcolor: value,
                                            border: `2px solid ${bulletOutlineColor(value)}`,
                                            outline: selected ? "2px solid" : "none",
                                            outlineColor: "primary.main",
                                            outlineOffset: 2,
                                        }}
                                    />
                                );
                            })}
                        </Box>
                    </Box>

                    <Box>
                        <Typography variant="caption" color="text.secondary" component="div">
                            Shape
                        </Typography>
                        <ToggleButtonGroup
                            exclusive
                            size="small"
                            fullWidth
                            value={bullet.shape}
                            onChange={(_, shape: BulletShape | null) => {
                                if (shape) onChange({ ...bullet, shape });
                            }}
                            sx={{ mt: 0.5 }}
                        >
                            {SHAPES.map(({ shape, label }) => (
                                <ToggleButton key={shape} value={shape} sx={{ gap: 1 }}>
                                    <ShapePreview bullet={bullet} shape={shape} />
                                    {label}
                                </ToggleButton>
                            ))}
                        </ToggleButtonGroup>
                    </Box>

                    <Box sx={{ display: "flex", justifyContent: "flex-end", gap: 1 }}>
                        <Button size="small" data-action="cancel" onClick={onCancel}>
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
