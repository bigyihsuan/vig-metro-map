import Box from "@mui/material/Box";
import ToggleButton from "@mui/material/ToggleButton";
import ToggleButtonGroup from "@mui/material/ToggleButtonGroup";
import Typography from "@mui/material/Typography";
import type { JSX } from "react/jsx-runtime";
import type { LineShape } from "../../model/linePath";

type LineKind = LineShape["kind"];

const OPTIONS: readonly { kind: LineKind; name: string }[] = [
    { kind: "straight", name: "Straight" },
    { kind: "turn", name: "90° turn" },
    { kind: "turn45", name: "45° turn" },
];

type LineKindFieldProps = {
    kind: LineKind;
    onChange: (kind: LineKind) => void;
};

/** Chooses the kind of line that drawing on the map adds. */
export default function LineKindField({ kind, onChange }: LineKindFieldProps): JSX.Element {
    return (
        <Box>
            <Typography
                variant="caption"
                color="text.secondary"
                component="div"
            >
                Draw lines
            </Typography>
            <ToggleButtonGroup
                exclusive
                fullWidth
                size="small"
                color="primary"
                aria-label="Draw lines"
                value={kind}
                // Null when the chosen one is clicked again, which changes nothing.
                onChange={(_e, next: LineKind | null) => next && onChange(next)}
                sx={{ mt: 0.5 }}
            >
                {OPTIONS.map((option) => (
                    <ToggleButton
                        key={option.kind}
                        value={option.kind}
                        // Marked as an action so Enter on it presses it instead of closing the dialog.
                        data-action="line-kind"
                    >
                        {option.name}
                    </ToggleButton>
                ))}
            </ToggleButtonGroup>
        </Box>
    );
}
