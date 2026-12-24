import { useTheme } from "@mui/material/styles";
import type { JSX } from "react/jsx-runtime";
import { CELL_PX, P_PX, U_PX } from "../../constants/units";
import type { Point } from "../../model/point";

const PIVOT_STROKE_PX = P_PX / 2;

/** A crosshair in a ring, marking the cell the group turns about. */
export default function PivotMarker({ point }: { point: Point }): JSX.Element {
    const theme = useTheme();
    const cx = point.x * CELL_PX;
    const cy = point.y * CELL_PX;
    const arm = U_PX / 2;
    const stroke = { stroke: theme.palette.primary.main, strokeWidth: PIVOT_STROKE_PX } as const;
    return (
        <g>
            <circle
                cx={cx}
                cy={cy}
                r={P_PX}
                fill="none"
                {...stroke}
            />
            <line
                x1={cx - arm}
                y1={cy}
                x2={cx + arm}
                y2={cy}
                {...stroke}
            />
            <line
                x1={cx}
                y1={cy - arm}
                x2={cx}
                y2={cy + arm}
                {...stroke}
            />
        </g>
    );
}
