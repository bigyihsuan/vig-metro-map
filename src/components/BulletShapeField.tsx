import Box from "@mui/material/Box";
import ToggleButton from "@mui/material/ToggleButton";
import ToggleButtonGroup from "@mui/material/ToggleButtonGroup";
import Typography from "@mui/material/Typography";
import type { JSX } from "react/jsx-runtime";
import { BulletShape, type BulletAppearance } from "../model/bullet";
import BulletIcon from "./BulletIcon";

/** Size of the bullet preview in each shape button. */
const SHAPE_PREVIEW_PX = 20;

const SHAPES: readonly { shape: BulletShape; label: string }[] = [
    { shape: BulletShape.CIRCLE, label: "Circle" },
    { shape: BulletShape.DIAMOND, label: "Diamond" },
];

type BulletShapeFieldProps = {
    /** The bullet whose shape is chosen, previewed in each shape. */
    bullet: BulletAppearance;
    onChange: (shape: BulletShape) => void;
    /** Default "Shape". */
    label?: string;
    /** Marks the buttons as actions, so Enter on one presses it instead of confirming the dialog. */
    action?: string;
};

/** Chooses the shape of a bullet, or of all of a service's bullets. */
export default function BulletShapeField({
    bullet,
    onChange,
    label = "Shape",
    action,
}: BulletShapeFieldProps): JSX.Element {
    return (
        <Box>
            <Typography
                variant="caption"
                color="text.secondary"
                component="div"
            >
                {label}
            </Typography>
            <ToggleButtonGroup
                exclusive
                size="small"
                fullWidth
                aria-label={label}
                value={bullet.shape}
                // Null when the chosen one is clicked again, which changes nothing.
                onChange={(_, shape: BulletShape | null) => shape && onChange(shape)}
                sx={{ mt: 0.5 }}
            >
                {SHAPES.map(({ shape, label }) => (
                    <ToggleButton
                        key={shape}
                        value={shape}
                        data-action={action}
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
    );
}
