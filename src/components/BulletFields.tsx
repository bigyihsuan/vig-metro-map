import Box from "@mui/material/Box";
import TextField from "@mui/material/TextField";
import ToggleButton from "@mui/material/ToggleButton";
import ToggleButtonGroup from "@mui/material/ToggleButtonGroup";
import Typography from "@mui/material/Typography";
import type { JSX } from "react/jsx-runtime";
import { Color, NYCT } from "../colors";
import { U_PX } from "../constants";
import { BulletShape, bulletOutlineColor, isValidSymbol, type Bullet } from "../model/bullet";
import BulletView from "./Bullet";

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

type BulletFieldsProps = {
    bullet: Bullet;
    onChange: (bullet: Bullet) => void;
    /** Whether the symbol field takes focus when mounted. */
    autoFocusSymbol?: boolean;
};

/** Form fields for a bullet's symbol, color and shape. */
export default function BulletFields({ bullet, onChange, autoFocusSymbol = false }: BulletFieldsProps): JSX.Element {
    return (
        <>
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
                <Box role="radiogroup" aria-label="Color" sx={{ display: "flex", flexWrap: "wrap", gap: 0.75, mt: 0.5 }}>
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
        </>
    );
}
