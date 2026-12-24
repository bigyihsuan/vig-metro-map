import type { JSX } from "react/jsx-runtime";
import { Color } from "../../constants/colors";
import { CELL_PX, P_PX, U_PX } from "../../constants/units";
import type { Point } from "../../model/point";

const STROKE_PX = P_PX / 2;
const OPACITY = 0.6;

/** A dotted bullet-sized outline marking the center of the label being placed. */
export default function LabelAnchor({ point }: { point: Point }): JSX.Element {
    return (
        <circle
            cx={point.x * CELL_PX}
            cy={point.y * CELL_PX}
            r={U_PX / 2 - STROKE_PX / 2}
            fill="none"
            stroke={Color.BLACK}
            strokeWidth={STROKE_PX}
            // Zero-length dashes with round caps draw as dots.
            strokeDasharray={`0 ${STROKE_PX * 2}`}
            strokeLinecap="round"
            opacity={OPACITY}
        />
    );
}
