import { CELL_PX } from "../constants/units";
import type { LinePath } from "../model/linePath";
import type { Position } from "../model/point";

/** An SVG path's coordinates for a position in cells. */
const at = (p: Position) => `${p.x * CELL_PX} ${p.y * CELL_PX}`;

/** An SVG path command for an arc of at most a half circle. `radius` is in cells. */
const arcTo = (radius: number, clockwise: boolean, end: Position) =>
    `A ${radius * CELL_PX} ${radius * CELL_PX} 0 0 ${clockwise ? 1 : 0} ${at(end)}`;

/** `p` moved by `by` cells along `direction`, a unit vector. */
const along = (p: Position, direction: Position, by: number): Position => ({
    x: p.x + direction.x * by,
    y: p.y + direction.y * by,
});

/** The unit vector from one position toward another. */
function direction(from: Position, to: Position): Position {
    const length = Math.hypot(to.x - from.x, to.y - from.y) || 1;
    return { x: (to.x - from.x) / length, y: (to.y - from.y) / length };
}

/** SVG path data, in world pixels, for the middle of a line. */
export function linePathData({ from, to, arc }: LinePath): string {
    if (!arc) return `M ${at(from)} L ${at(to)}`;
    return `M ${at(from)} L ${at(arc.start)} ${arcTo(arc.radius, arc.clockwise, arc.end)} L ${at(to)}`;
}

/**
 * SVG path data, in world pixels, for the outline of everything within
 * `marginPx` of a line: both of its sides, joined by half circles around its ends.
 */
export function lineOutlineData({ from, to, arc }: LinePath, marginPx: number): string {
    const margin = marginPx / CELL_PX;
    if (!arc) {
        const { x, y } = direction(from, to);
        // Its left side on the way there, and its right side on the way back.
        const left = { x: y, y: -x };
        return [
            `M ${at(along(from, left, margin))}`,
            `L ${at(along(to, left, margin))}`,
            arcTo(margin, true, along(to, left, -margin)),
            `L ${at(along(from, left, -margin))}`,
            arcTo(margin, true, along(from, left, margin)),
            "Z",
        ].join(" ");
    }

    const { corner, radius, clockwise } = arc;
    const d1 = direction(arc.start, corner);
    const d2 = direction(corner, arc.end);
    // Each side turns around the arc's center too, about a corner of its own.
    const outer = along(along(corner, d1, margin), d2, -margin);
    const inner = along(along(corner, d1, -margin), d2, margin);
    const outerRadius = radius + margin;
    // A turn tighter than the margin has a sharp corner on the inside.
    const innerRadius = Math.max(radius - margin, 0);
    return [
        `M ${at(along(from, d2, -margin))}`,
        `L ${at(along(outer, d1, -outerRadius))}`,
        arcTo(outerRadius, clockwise, along(outer, d2, outerRadius)),
        `L ${at(along(to, d1, margin))}`,
        arcTo(margin, clockwise, along(to, d1, -margin)),
        `L ${at(along(inner, d2, innerRadius))}`,
        arcTo(innerRadius, !clockwise, along(inner, d1, -innerRadius)),
        `L ${at(along(from, d2, margin))}`,
        arcTo(margin, clockwise, along(from, d2, -margin)),
        "Z",
    ].join(" ");
}
