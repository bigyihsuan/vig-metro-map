import Box from "@mui/material/Box";
import Slider from "@mui/material/Slider";
import Typography from "@mui/material/Typography";
import type { JSX } from "react/jsx-runtime";
import { MAX_BEND } from "../../model/transfer";

/** Degrees between the values the slider stops at. */
const STEP = 5;

type BendFieldProps = {
    /** In degrees; see `DottedTransfer`. */
    bend: number;
    onChange: (bend: number) => void;
};

/** Chooses how much a dotted transfer bends, and to which side. It is straight in the middle of the slider. */
export default function BendField({ bend, onChange }: BendFieldProps): JSX.Element {
    return (
        <Box>
            <Typography
                variant="caption"
                color="text.secondary"
                component="div"
            >
                Bend {bend}°
            </Typography>
            {/* Room for the thumb, which sticks out at the ends. */}
            <Box sx={{ px: 1.5 }}>
                <Slider
                    size="small"
                    aria-label="Bend"
                    value={bend}
                    min={-MAX_BEND}
                    max={MAX_BEND}
                    step={STEP}
                    marks={[{ value: 0 }]}
                    track={false}
                    onChange={(_e, next) => onChange(next)}
                />
            </Box>
        </Box>
    );
}
