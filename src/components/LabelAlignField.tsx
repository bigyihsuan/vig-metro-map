import Box from "@mui/material/Box";
import ToggleButton from "@mui/material/ToggleButton";
import Typography from "@mui/material/Typography";
import type { JSX } from "react/jsx-runtime";
import {
    DEFAULT_LABEL_ALIGN,
    type LabelAlign,
    type LabelHorizontalAlign,
    type LabelVerticalAlign,
} from "../model/station";

const VERTICAL: readonly LabelVerticalAlign[] = ["top", "middle", "bottom"];
const HORIZONTAL: readonly LabelHorizontalAlign[] = ["left", "center", "right"];

const BUTTON_PX = 28;
const DOT_PX = 6;

function alignName({ horizontal, vertical }: LabelAlign): string {
    const name = vertical === "middle" && horizontal === "center" ? "center" : `${vertical} ${horizontal}`;
    return name.charAt(0).toUpperCase() + name.slice(1);
}

type LabelAlignFieldProps = {
    /** The current alignment; `DEFAULT_LABEL_ALIGN` if undefined. */
    align: LabelAlign | undefined;
    onChange: (align: LabelAlign) => void;
};

/**
 * A 3 by 3 grid of buttons choosing which point of a station label's text
 * sits on its cell: top, middle or bottom, and left, center or right.
 */
export default function LabelAlignField({ align = DEFAULT_LABEL_ALIGN, onChange }: LabelAlignFieldProps): JSX.Element {
    return (
        <Box>
            <Typography
                variant="caption"
                color="text.secondary"
                component="div"
            >
                Text anchor
            </Typography>
            <Box
                role="radiogroup"
                aria-label="Text anchor"
                sx={{
                    display: "grid",
                    gridTemplateColumns: `repeat(3, ${BUTTON_PX}px)`,
                    gap: 0.5,
                    mt: 0.5,
                }}
            >
                {VERTICAL.flatMap((vertical) =>
                    HORIZONTAL.map((horizontal) => {
                        const option = { horizontal, vertical };
                        const selected = align.horizontal === horizontal && align.vertical === vertical;
                        const name = alignName(option);
                        return (
                            <ToggleButton
                                key={`${vertical}-${horizontal}`}
                                value={name}
                                selected={selected}
                                role="radio"
                                aria-checked={selected}
                                aria-label={name}
                                title={name}
                                // Marked as an action so Enter on it presses it instead of closing the dialog.
                                data-action="label-align"
                                onClick={() => onChange(option)}
                                sx={{
                                    width: BUTTON_PX,
                                    height: BUTTON_PX,
                                    p: 0.5,
                                    display: "flex",
                                    alignItems: { top: "flex-start", middle: "center", bottom: "flex-end" }[vertical],
                                    justifyContent: { left: "flex-start", center: "center", right: "flex-end" }[
                                        horizontal
                                    ],
                                }}
                            >
                                <Box
                                    sx={{
                                        width: DOT_PX,
                                        height: DOT_PX,
                                        borderRadius: "50%",
                                        bgcolor: "currentColor",
                                    }}
                                />
                            </ToggleButton>
                        );
                    }),
                )}
            </Box>
        </Box>
    );
}
