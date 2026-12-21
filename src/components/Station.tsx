import type { JSX } from "react/jsx-runtime";
import { Color } from "../colors";
import { CELL_PX, U_PX } from "../constants";
import type { StationLabel, Station } from "../model/station";
import BulletView, { BULLET_FONT_FAMILY } from "./Bullet";

const LABEL_FONT_SIZE = U_PX * 0.4;
const LABEL_FONT_WEIGHT = 200;
const LABEL_LINE_HEIGHT = LABEL_FONT_SIZE * 1.2;
const GHOST_OPACITY = 0.4;

type StationLabelViewProps = {
    label: StationLabel;
    /** Draw translucent, as a placement preview. */
    ghost?: boolean;
};

/**
 * Renders a station label in world coordinates. Each line is centered
 * horizontally, and the block of lines is centered vertically, on the label's cell.
 */
export function StationLabelView({ label, ghost = false }: StationLabelViewProps): JSX.Element {
    const cx = label.point.x * CELL_PX;
    const cy = label.point.y * CELL_PX;
    const lines = label.name.split("\n");

    return (
        <text
            transform={`translate(${cx} ${cy})`}
            opacity={ghost ? GHOST_OPACITY : undefined}
            textAnchor="middle"
            dominantBaseline="central"
            fill={Color.BLACK}
            fontFamily={BULLET_FONT_FAMILY}
            fontWeight={LABEL_FONT_WEIGHT}
            fontSize={LABEL_FONT_SIZE}
            style={{ whiteSpace: "pre" }}
        >
            {lines.map((line, i) => (
                <tspan key={i} x={0} y={(i - (lines.length - 1) / 2) * LABEL_LINE_HEIGHT}>
                    {line}
                </tspan>
            ))}
        </text>
    );
}

type StationViewProps = {
    station: Station;
};

/** Renders a station's bullets and its label in world coordinates. */
export default function StationView({ station }: StationViewProps): JSX.Element {
    return (
        <g>
            {station.bullets.map((bullet) => (
                <BulletView key={`${bullet.point.x},${bullet.point.y}`} bullet={bullet} />
            ))}
            <StationLabelView label={station.label} />
        </g>
    );
}
