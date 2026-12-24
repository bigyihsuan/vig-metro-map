import { useTheme } from "@mui/material/styles";
import type { JSX } from "react/jsx-runtime";
import { CELL_PX, P_PX } from "../constants/units";
import type { Point } from "../model/point";

const STROKE_PX = P_PX / 2;
/** Length of each corner's two strokes. */
const CORNER_PX = CELL_PX / 4;

/** Brackets at the corners of a cell, marking it as a station's anchor. */
export default function StationAnchorMarker({ point }: { point: Point }): JSX.Element {
    const theme = useTheme();
    return (
        <rect
            x={(point.x - 0.5) * CELL_PX}
            y={(point.y - 0.5) * CELL_PX}
            width={CELL_PX}
            height={CELL_PX}
            fill="none"
            stroke={theme.palette.primary.main}
            strokeWidth={STROKE_PX}
            // Along each side: a corner, a gap, and the next corner.
            strokeDasharray={`${CORNER_PX} ${CELL_PX - 2 * CORNER_PX} ${CORNER_PX} 0`}
        />
    );
}
