import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import ButtonGroup from "@mui/material/ButtonGroup";
import ToggleButton from "@mui/material/ToggleButton";
import ToggleButtonGroup from "@mui/material/ToggleButtonGroup";
import Typography from "@mui/material/Typography";
import type { JSX } from "react/jsx-runtime";
import type { Axis } from "../../model/point";
import { flipTrunk, type TransferTrunk } from "../../model/transfer";

const AXES: readonly { axis: Axis; name: string }[] = [
    { axis: "horizontal", name: "Horizontal" },
    { axis: "vertical", name: "Vertical" },
];

/** The buttons that move a trunk by one cell, from left to right. */
const MOVES: Record<Axis, readonly { by: number; name: string }[]> = {
    horizontal: [
        { by: -1, name: "Up" },
        { by: 1, name: "Down" },
    ],
    vertical: [
        { by: -1, name: "Left" },
        { by: 1, name: "Right" },
    ],
};

type TrunkFieldProps = {
    trunk: TransferTrunk;
    onChange: (trunk: TransferTrunk) => void;
};

/** Chooses which way a transfer's trunk runs, and moves it a cell at a time. */
export default function TrunkField({ trunk, onChange }: TrunkFieldProps): JSX.Element {
    return (
        <Box>
            <Typography
                variant="caption"
                color="text.secondary"
                component="div"
            >
                Trunk
            </Typography>
            <ToggleButtonGroup
                exclusive
                fullWidth
                size="small"
                color="primary"
                aria-label="Trunk direction"
                value={trunk.axis}
                // Null when the chosen one is clicked again, which changes nothing.
                onChange={(_e, next: Axis | null) => next && onChange(flipTrunk(trunk))}
                sx={{ mt: 0.5 }}
            >
                {AXES.map(({ axis, name }) => (
                    <ToggleButton
                        key={axis}
                        value={axis}
                        // Marked as an action so Enter on it presses it instead of closing the dialog.
                        data-action="trunk-axis"
                    >
                        {name}
                    </ToggleButton>
                ))}
            </ToggleButtonGroup>
            <ButtonGroup
                size="small"
                fullWidth
                aria-label="Move trunk"
                sx={{ mt: 1 }}
            >
                {MOVES[trunk.axis].map(({ by, name }) => (
                    <Button
                        key={name}
                        aria-label={`Move trunk ${name.toLowerCase()}`}
                        data-action="move-trunk"
                        onClick={() => onChange({ ...trunk, offset: trunk.offset + by })}
                    >
                        {name}
                    </Button>
                ))}
            </ButtonGroup>
        </Box>
    );
}
