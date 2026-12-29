import { CELL_PX, P_PX } from "../constants/units";
import { direction, ROUNDING, type LineEnds } from "../model/linePath";
import { distance, type Position } from "../model/point";

/**
 * How far the centers of the circles that round off a blob's inner corners are from its
 * spine, in cells. All of its edges there turn around the same center, so its outline keeps its width.
 */
export const CORNER_CENTER = (P_PX * 7.5) / CELL_PX;

/** An SVG path's coordinates for a position in cells. */
const at = (p: Position) => `${p.x * CELL_PX} ${p.y * CELL_PX}`;

/** SVG path data, in world pixels, for the spine of a blob, to be stroked with round ends. */
export function blobSpineData(spine: readonly LineEnds[]): string {
    return spine.map(({ from, to }) => `M ${at(from)} L ${at(to)}`).join(" ");
}

/**
 * SVG path data, in world pixels, for what to fill besides the strokes of a blob's spine, so that its
 * inner corners are rounded. `halfWidthPx` is how far the strokes go to each side of the spine.
 * A corner whose segments are too short for it is rounded less, or not at all.
 */
export function blobCornerData(spine: readonly LineEnds[], halfWidthPx: number): string {
    const halfWidth = halfWidthPx / CELL_PX;
    return corners(spine)
        .flatMap(({ point, a, b, angle, room }) => {
            const slope = Math.tan(angle / 2);
            const center = Math.min(CORNER_CENTER, room * slope);
            const radius = center - halfWidth;
            if (radius < ROUNDING) return [];
            const along = center / slope;
            // Where the circle meets the edge of each stroke.
            const start = {
                x: point.x + a.x * along - a.y * halfWidth,
                y: point.y + a.y * along + a.x * halfWidth,
            };
            const end = {
                x: point.x + b.x * along + b.y * halfWidth,
                y: point.y + b.y * along - b.x * halfWidth,
            };
            const r = radius * CELL_PX;
            return [`M ${at(point)} L ${at(start)} A ${r} ${r} 0 0 0 ${at(end)} Z`];
        })
        .join(" ");
}

/**
 * An inner corner: two segments next to each other around a point, by the unit
 * vectors along them, `b` clockwise from `a` by `angle`, less than a half turn. `room` is how long the shorter one is.
 */
type Corner = { point: Position; a: Position; b: Position; angle: number; room: number };

function corners(spine: readonly LineEnds[]): Corner[] {
    const points: Position[] = [];
    for (const p of spine.flatMap(({ from, to }) => [from, to])) {
        if (!points.some((q) => distance(p, q) < ROUNDING)) points.push(p);
    }
    return points.flatMap((point) => {
        const arms = armsAt(spine, point)
            .map((way) => ({ way, heading: Math.atan2(way.y, way.x) }))
            .sort((a, b) => a.heading - b.heading);
        return arms.flatMap(({ way: a, heading }, i) => {
            const next = arms[(i + 1) % arms.length];
            const angle = next.heading - heading + (i + 1 === arms.length ? 2 * Math.PI : 0);
            if (angle < ROUNDING || angle > Math.PI - ROUNDING) return [];
            const room = Math.min(straightLength(spine, point, a), straightLength(spine, point, next.way));
            return [{ point, a, b: next.way, angle, room }];
        });
    });
}

/** The unit vectors along the segments that end at a point, away from it. */
function armsAt(spine: readonly LineEnds[], point: Position): Position[] {
    return farEnds(spine, point).map((end) => direction(point, end));
}

/** The other ends of the segments that end at a point. */
function farEnds(spine: readonly LineEnds[], point: Position): Position[] {
    return spine.flatMap(({ from, to }) => {
        if (distance(from, to) < ROUNDING) return [];
        if (distance(from, point) < ROUNDING) return [to];
        return distance(to, point) < ROUNDING ? [from] : [];
    });
}

/** How far the spine goes straight on from a point in a direction, through any number of segments. */
function straightLength(spine: readonly LineEnds[], point: Position, way: Position): number {
    const next = farEnds(spine, point).find((end) => {
        const d = direction(point, end);
        return d.x * way.x + d.y * way.y > 0 && Math.abs(d.x * way.y - d.y * way.x) < ROUNDING;
    });
    return next ? distance(point, next) + straightLength(spine, next, way) : 0;
}
