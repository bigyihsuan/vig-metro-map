import type { JSX } from "react/jsx-runtime";
import { Color } from "../colors";
import { CELL_PX, P_PX, U_PX } from "../constants";
import { elementRefProps, type ElementRef } from "../model/elementRef";
import { stationTransferBars, type StationLabel, type Station } from "../model/station";
import BulletView, { BULLET_FONT_FAMILY } from "./Bullet";

const LABEL_FONT_SIZE = U_PX;
const LABEL_FONT_WEIGHT = 400;
const LABEL_LINE_HEIGHT = LABEL_FONT_SIZE * 1.2;
const GHOST_OPACITY = 0.4;
/** Width of the thick transfer bar joining a station's bullets. */
const TRANSFER_BAR_PX = U_PX / 2;
/** Width of the thin transfer line across a gap between a station's bullets. */
const THIN_TRANSFER_PX = P_PX;

type StationLabelViewProps = {
    label: StationLabel;
    /** Draw translucent, as a placement preview. */
    ghost?: boolean;
    /** Makes the label clickable, reporting this ref when clicked. */
    elementRef?: ElementRef;
};

/**
 * Renders a station label in world coordinates. Each line is centered
 * horizontally, and the block of lines is centered vertically, on the label's cell.
 */
export function StationLabelView({ label, ghost = false, elementRef }: StationLabelViewProps): JSX.Element {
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
            {...(elementRef && elementRefProps(elementRef))}
            style={{ whiteSpace: "pre", ...(elementRef && elementRefProps(elementRef).style) }}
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
    /** Makes the station's bullets and label clickable. */
    inspectable?: boolean;
};

/**
 * Renders a station in world coordinates: its transfer bars (thick between
 * neighboring bullets, thin across gaps), its
 * bullets on top of them, and its label.
 */
export default function StationView({ station, inspectable = false }: StationViewProps): JSX.Element {
    return (
        <g>
            {stationTransferBars(station).map(({ from, to, thin }) => (
                // Butt ends at the bullet centers stay hidden under the bullets.
                <line
                    key={`${from.x},${from.y}-${to.x},${to.y}`}
                    x1={from.x * CELL_PX}
                    y1={from.y * CELL_PX}
                    x2={to.x * CELL_PX}
                    y2={to.y * CELL_PX}
                    stroke={Color.BLACK}
                    strokeWidth={thin ? THIN_TRANSFER_PX : TRANSFER_BAR_PX}
                    strokeLinecap="butt"
                />
            ))}
            {station.bullets.map((bullet) => (
                <BulletView
                    key={bullet.id}
                    bullet={bullet}
                    elementRef={inspectable ? { kind: "bullet", id: bullet.id } : undefined}
                />
            ))}
            <StationLabelView
                label={station.label}
                elementRef={inspectable ? { kind: "stationLabel", station: station.id } : undefined}
            />
        </g>
    );
}
