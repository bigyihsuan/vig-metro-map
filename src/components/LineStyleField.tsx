import Box from "@mui/material/Box";
import ToggleButton from "@mui/material/ToggleButton";
import ToggleButtonGroup from "@mui/material/ToggleButtonGroup";
import Typography from "@mui/material/Typography";
import type { JSX } from "react/jsx-runtime";
import type { LineStyle } from "../model/line";

const OPTIONS: readonly { lineStyle: LineStyle; name: string }[] = [
    { lineStyle: "solid", name: "Solid" },
    { lineStyle: "striped", name: "Striped" },
];

type LineStyleFieldProps = {
    lineStyle: LineStyle;
    onChange: (lineStyle: LineStyle) => void;
};

/** Chooses the style of a line, or of all of a service's lines. */
export default function LineStyleField({ lineStyle, onChange }: LineStyleFieldProps): JSX.Element {
    return (
        <Box>
            <Typography
                variant="caption"
                color="text.secondary"
                component="div"
            >
                Line style
            </Typography>
            <ToggleButtonGroup
                exclusive
                fullWidth
                size="small"
                color="primary"
                aria-label="Line style"
                value={lineStyle}
                // Null when the chosen one is clicked again, which changes nothing.
                onChange={(_e, next: LineStyle | null) => next && onChange(next)}
                sx={{ mt: 0.5 }}
            >
                {OPTIONS.map((option) => (
                    <ToggleButton
                        key={option.lineStyle}
                        value={option.lineStyle}
                        // Marked as an action so Enter on it presses it instead of closing the dialog.
                        data-action="line-style"
                    >
                        {option.name}
                    </ToggleButton>
                ))}
            </ToggleButtonGroup>
        </Box>
    );
}
