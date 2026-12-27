import KeyboardArrowDownIcon from "@mui/icons-material/KeyboardArrowDown";
import KeyboardArrowUpIcon from "@mui/icons-material/KeyboardArrowUp";
import KeyboardDoubleArrowDownIcon from "@mui/icons-material/KeyboardDoubleArrowDown";
import KeyboardDoubleArrowUpIcon from "@mui/icons-material/KeyboardDoubleArrowUp";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import ButtonGroup from "@mui/material/ButtonGroup";
import Typography from "@mui/material/Typography";
import type { JSX } from "react/jsx-runtime";
import type { LayerMove } from "../../model/line";

/** The buttons from left to right: downward moves, then upward ones, the farthest moves at the ends. */
const MOVES: readonly { move: LayerMove; label: string; name: string; Icon: typeof KeyboardArrowUpIcon }[] = [
    { move: "bottom", label: "Bottom", name: "Move to bottom", Icon: KeyboardDoubleArrowDownIcon },
    { move: "down", label: "Down", name: "Move down 1 layer", Icon: KeyboardArrowDownIcon },
    { move: "up", label: "Up", name: "Move up 1 layer", Icon: KeyboardArrowUpIcon },
    { move: "top", label: "Top", name: "Move to top", Icon: KeyboardDoubleArrowUpIcon },
];

type LayerFieldProps = {
    layer: number;
    /** Whether a move would change anything; its button is disabled if not. */
    canMove: (move: LayerMove) => boolean;
    onMove: (move: LayerMove) => void;
};

/** Shows a line's layer, with buttons that move the line to the top or bottom, or by one layer. */
export default function LayerField({ layer, canMove, onMove }: LayerFieldProps): JSX.Element {
    return (
        <Box>
            <Typography
                variant="caption"
                color="text.secondary"
                component="div"
            >
                Layer {layer}
            </Typography>
            <ButtonGroup
                size="small"
                fullWidth
                aria-label="Layer"
                sx={{ mt: 0.5 }}
            >
                {MOVES.map(({ move, label, name, Icon }) => (
                    <Button
                        key={move}
                        aria-label={name}
                        title={name}
                        disabled={!canMove(move)}
                        // Marked as an action so Enter on it presses it instead of closing the dialog.
                        data-action={`layer-${move}`}
                        onClick={() => onMove(move)}
                        // The icon goes above the text, so that all four fit across the sidebar.
                        sx={{ flexDirection: "column", px: 0.5, textTransform: "none" }}
                    >
                        <Icon fontSize="small" />
                        {label}
                    </Button>
                ))}
            </ButtonGroup>
        </Box>
    );
}
