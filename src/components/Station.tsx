import type { JSX } from "react/jsx-runtime";
import { Color } from "../colors";
import { CELL_PX, U_PX } from "../constants";
import { elementRefProps, type ElementRef } from "../model/elementRef";
import { stationTransferBars, type StationLabel, type Station } from "../model/station";
import BulletView, { BULLET_FONT_FAMILY } from "./Bullet";

const LABEL_FONT_SIZE = U_PX;
const LABEL_FONT_WEIGHT = 400;
const LABEL_LINE_HEIGHT = LABEL_FONT_SIZE * 1.2;
const GHOST_OPACITY = 0.4;
/** Width of the thick transfer bar joining a station's bullets. */
const TRANSFER_BAR_PX = U_PX / 2;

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
    /** The station's place in `doc.stations`. When given, its bullets and label are clickable. */
    index?: number;
};

/**
 * Renders a station in world coordinates: its thick transfer bars, its
 * bullets on top of them, and its label.
 */
export default function StationView({ station, index }: StationViewProps): JSX.Element {
    return (
        <g>
            {stationTransferBars(station).map(({ from, to }) => (
                // Butt ends at the bullet centers stay hidden under the bullets.
                <line
                    key={`${from.x},${from.y}-${to.x},${to.y}`}
                    x1={from.x * CELL_PX}
                    y1={from.y * CELL_PX}
                    x2={to.x * CELL_PX}
                    y2={to.y * CELL_PX}
                    stroke={Color.BLACK}
                    strokeWidth={TRANSFER_BAR_PX}
                    strokeLinecap="butt"
                />
            ))}
            {station.bullets.map((bullet, i) => (
                <BulletView
                    key={`${bullet.point.x},${bullet.point.y}`}
                    bullet={bullet}
                    elementRef={index === undefined ? undefined : { kind: "stationBullet", station: index, bullet: i }}
                />
            ))}
            <StationLabelView
                label={station.label}
                elementRef={index === undefined ? undefined : { kind: "stationLabel", station: index }}
            />
        </g>
    );
}
