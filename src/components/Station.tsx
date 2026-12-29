import type { JSX } from "react/jsx-runtime";
import { Color } from "../constants/colors";
import { CELL_PX, THIN_TRANSFER_WIDTH, U_PX } from "../constants/units";
import { elementRefProps, type ElementRef } from "../model/elementRef";
import {
    bulletPositions,
    DEFAULT_LABEL_ALIGN,
    stationTransferBars,
    type LabelHorizontalAlign,
    type LabelVerticalAlign,
    type Station,
    type StationLabel,
} from "../model/station";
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

const TEXT_ANCHOR: Record<LabelHorizontalAlign, "start" | "middle" | "end"> = {
    left: "start",
    center: "middle",
    right: "end",
};

/** Where the lines are anchored horizontally, from the center of the label's cell. */
const ANCHOR_OFFSET_PX: Record<LabelHorizontalAlign, number> = {
    left: -CELL_PX / 2,
    center: 0,
    right: CELL_PX / 2,
};

/** How many lines above the point the first line's center sits, for a label of `count` lines. */
function linesAbovePoint(vertical: LabelVerticalAlign, count: number): number {
    if (vertical === "top") return 0;
    if (vertical === "bottom") return count - 1;
    return (count - 1) / 2;
}

/**
 * Renders a station label in world coordinates, aligned against the label's
 * cell as its `align` says: each line starts at the cell's left edge, is
 * centered on the cell or ends at its right edge, and the first line, the
 * block of lines or the last line is centered vertically on it.
 */
export function StationLabelView({ label, ghost = false, elementRef }: StationLabelViewProps): JSX.Element {
    const cx = label.point.x * CELL_PX;
    const cy = label.point.y * CELL_PX;
    const lines = label.name.split("\n");
    const { horizontal, vertical } = label.align ?? DEFAULT_LABEL_ALIGN;
    const above = linesAbovePoint(vertical, lines.length);

    return (
        <text
            transform={`translate(${cx} ${cy})`}
            opacity={ghost ? GHOST_OPACITY : undefined}
            textAnchor={TEXT_ANCHOR[horizontal]}
            dominantBaseline="central"
            fill={Color.BLACK}
            fontFamily={BULLET_FONT_FAMILY}
            fontWeight={LABEL_FONT_WEIGHT}
            fontSize={LABEL_FONT_SIZE}
            {...(elementRef && elementRefProps(elementRef))}
            style={{ whiteSpace: "pre", ...(elementRef && elementRefProps(elementRef).style) }}
        >
            {lines.map((line, i) => (
                <tspan
                    key={i}
                    x={ANCHOR_OFFSET_PX[horizontal]}
                    y={(i - above) * LABEL_LINE_HEIGHT}
                >
                    {line}
                </tspan>
            ))}
        </text>
    );
}

/** Parts of a station drawn translucent, as a preview of where they are going. */
export type StationGhost = {
    /** IDs of the bullets drawn translucent. */
    bullets: ReadonlySet<string>;
    label: boolean;
    /** The transfer bars. */
    bars: boolean;
};

type StationViewProps = {
    station: Station;
    /** Makes the station's bullets and label clickable. */
    inspectable?: boolean;
    /** Parts to draw translucent; none if omitted. */
    ghost?: StationGhost;
    /** Draws the label translucent if it is hidden, rather than not at all. */
    showHiddenLabel?: boolean;
};

/**
 * Renders a station in world coordinates: its transfer bars (thick between
 * neighboring bullets, thin across gaps), its
 * bullets on top of them, and its label, unless that is hidden.
 */
export default function StationView({
    station,
    inspectable = false,
    ghost,
    showHiddenLabel = false,
}: StationViewProps): JSX.Element {
    const { hidden = false } = station.label;
    // A wholly translucent station is faded as one, so its bars do not show through its bullets.
    const whole =
        ghost !== undefined && ghost.bars && ghost.label && station.bullets.every((b) => ghost.bullets.has(b.id));
    const part = whole ? undefined : ghost;
    const positions = bulletPositions(station);
    return (
        <g opacity={whole ? GHOST_OPACITY : undefined}>
            <g opacity={part?.bars ? GHOST_OPACITY : undefined}>
                {stationTransferBars(station).map(({ from, to, thin }) => (
                    // Butt ends at the bullet centers stay hidden under the bullets.
                    <line
                        key={`${from.x},${from.y}-${to.x},${to.y}`}
                        x1={from.x * CELL_PX}
                        y1={from.y * CELL_PX}
                        x2={to.x * CELL_PX}
                        y2={to.y * CELL_PX}
                        stroke={Color.BLACK}
                        strokeWidth={thin ? THIN_TRANSFER_WIDTH : TRANSFER_BAR_PX}
                        strokeLinecap="butt"
                    />
                ))}
            </g>
            {station.bullets.map((bullet, i) => (
                <BulletView
                    key={bullet.id}
                    bullet={bullet}
                    position={positions[i]}
                    ghost={part?.bullets.has(bullet.id)}
                    elementRef={inspectable ? { kind: "bullet", id: bullet.id } : undefined}
                />
            ))}
            {(!hidden || showHiddenLabel) && (
                <StationLabelView
                    label={station.label}
                    ghost={!whole && (hidden || part?.label)}
                    elementRef={inspectable ? { kind: "stationLabel", station: station.id } : undefined}
                />
            )}
        </g>
    );
}
