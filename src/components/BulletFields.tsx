import Box from "@mui/material/Box";
import TextField from "@mui/material/TextField";
import ToggleButton from "@mui/material/ToggleButton";
import ToggleButtonGroup from "@mui/material/ToggleButtonGroup";
import Typography from "@mui/material/Typography";
import type { JSX } from "react/jsx-runtime";
import { BulletShape, isValidSymbol, type BulletAppearance } from "../model/bullet";
import BulletIcon from "./BulletIcon";
import ColorField from "./ColorField";

/** Size of the bullet preview in each shape button. */
const SHAPE_PREVIEW_PX = 20;

const SHAPES: readonly { shape: BulletShape; label: string }[] = [
    { shape: BulletShape.CIRCLE, label: "Circle" },
    { shape: BulletShape.DIAMOND, label: "Diamond" },
];

type BulletFieldsProps<B extends BulletAppearance> = {
    bullet: B;
    onChange: (bullet: B) => void;
    /** Whether the symbol field takes focus when mounted. */
    autoFocusSymbol?: boolean;
};

/** Form fields for a bullet's symbol, color and shape. */
export default function BulletFields<B extends BulletAppearance>({
    bullet,
    onChange,
    autoFocusSymbol = false,
}: BulletFieldsProps<B>): JSX.Element {
    return (
        <>
            <TextField
                label="Symbol"
                size="small"
                autoFocus={autoFocusSymbol}
                value={bullet.symbol}
                helperText="0-2 characters"
                onChange={(e) => {
                    if (isValidSymbol(e.target.value)) {
                        onChange({ ...bullet, symbol: e.target.value });
                    }
                }}
            />

            <ColorField
                color={bullet.color}
                onChange={(color) => onChange({ ...bullet, color })}
            />

            <Box>
                <Typography
                    variant="caption"
                    color="text.secondary"
                    component="div"
                >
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
                        <ToggleButton
                            key={shape}
                            value={shape}
                            sx={{ gap: 1 }}
                        >
                            <BulletIcon
                                bullet={{ ...bullet, shape }}
                                size={SHAPE_PREVIEW_PX}
                            />
                            {label}
                        </ToggleButton>
                    ))}
                </ToggleButtonGroup>
            </Box>
        </>
    );
}
