import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import type { JSX } from "react/jsx-runtime";
import { Color, NYCT } from "../constants/colors";
import { bulletOutlineColor } from "../model/bullet";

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
type ColorFieldProps = {
    /** Hex color. */
    color: string;
    onChange: (color: string) => void;
};

/** Form field that picks a color from the palette. */
export default function ColorField({ color, onChange }: ColorFieldProps): JSX.Element {
    return (
        <Box>
            <Typography
                variant="caption"
                color="text.secondary"
                component="div"
            >
                Color
            </Typography>
            <Box
                role="radiogroup"
                aria-label="Color"
                sx={{ display: "flex", flexWrap: "wrap", gap: 0.75, mt: 0.5 }}
            >
                {PALETTE.map(({ name, value }) => {
                    const selected = color.toLowerCase() === value;
                    return (
                        <Box
                            key={value}
                            component="button"
                            type="button"
                            role="radio"
                            aria-checked={selected}
                            aria-label={name.replace("_", " ").toLowerCase()}
                            title={name}
                            onClick={() => onChange(value)}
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
    );
}
