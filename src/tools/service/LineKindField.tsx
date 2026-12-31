import Box from "@mui/material/Box";
import ToggleButton from "@mui/material/ToggleButton";
import ToggleButtonGroup, { toggleButtonGroupClasses } from "@mui/material/ToggleButtonGroup";
import Typography from "@mui/material/Typography";
import type { JSX } from "react/jsx-runtime";
import type { LineShape } from "../../model/linePath";

/** Kinds of line to draw: the kinds of shape, with 90-degree turns that have diagonal legs apart from the others. */
export type LineKind = LineShape["kind"] | "diagonalTurn";

const OPTIONS: readonly { kind: LineKind; name: string }[] = [
    { kind: "straight", name: "Straight" },
    { kind: "turn45", name: "45° turn" },
    { kind: "turn135", name: "135° turn" },
    { kind: "turn", name: "90° turn" },
    { kind: "diagonalTurn", name: "90° diagonal" },
];

type LineKindFieldProps = {
    /** Null while not drawing. */
    kind: LineKind | null;
    onChange: (kind: LineKind | null) => void;
};

/** Starts drawing lines of a kind on the map, or stops if that kind's button is clicked again. */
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
                // Null when the chosen one is clicked again.
                onChange={(_e, next: LineKind | null) => onChange(next)}
                // In two rows, as they do not fit in one, so each button gets its own border back.
                sx={{
                    mt: 0.5,
                    display: "grid",
                    gridTemplateColumns: "repeat(3, 1fr)",
                    gap: 0.5,
                    [`& .${toggleButtonGroupClasses.grouped}`]: {
                        m: 0,
                        border: 1,
                        borderColor: "divider",
                        borderRadius: 1,
                    },
                }}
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
