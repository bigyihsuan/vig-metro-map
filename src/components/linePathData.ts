import { CELL_PX, LINE_WIDTH } from "../constants/units";
import { direction, turnFrame, type LinePath } from "../model/linePath";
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
    const { d1, d2, n1, n2, inside, reach } = turnFrame(arc.start, corner, arc.end);
    // Each side turns around the arc's center too, about a corner of its own.
    const outer = along(corner, inside, -margin);
    const inner = along(corner, inside, margin);
    const outerRadius = radius + margin;
    // A turn tighter than the margin has a sharp corner on the inside.
    const innerRadius = Math.max(radius - margin, 0);
    return [
        `M ${at(along(from, n1, -margin))}`,
        `L ${at(along(outer, d1, -outerRadius * reach))}`,
        arcTo(outerRadius, clockwise, along(outer, d2, outerRadius * reach)),
        `L ${at(along(to, n2, -margin))}`,
        arcTo(margin, clockwise, along(to, n2, margin)),
        `L ${at(along(inner, d2, innerRadius * reach))}`,
        arcTo(innerRadius, !clockwise, along(inner, d1, -innerRadius * reach)),
        `L ${at(along(from, n1, margin))}`,
        arcTo(margin, clockwise, along(from, n1, -margin)),
        "Z",
    ].join(" ");
}

/** Lines leaving a bullet at less than this sine of an angle go the same way. */
const SAME_WAY = 1e-6;

/** One of the two ends of a line. */
type LineEnd = "from" | "to";

/** Which way a line sets off from one of its ends, as a unit vector. */
function leaving({ from, to, arc }: LinePath, end: LineEnd): Position {
    // Toward the corner rather than the arc, as the leg before the arc may have no length.
    return end === "from" ? direction(from, arc?.corner ?? to) : direction(to, arc?.corner ?? from);
}

/**
 * How far from a bullet, in world pixels, a line covers another one that meets
 * it there, counting everything within `marginPx` of the first line: around its
 * round end, and in the angle between the two. Null if they set off the same way, as
 * then there is no such angle, and the one on top runs over the other until they part.
 */
export function jointRadius(
    line: { path: LinePath; end: LineEnd },
    other: { path: LinePath; end: LineEnd },
    marginPx: number,
): number | null {
    const a = leaving(line.path, line.end);
    const b = leaving(other.path, other.end);
    const cos = a.x * b.x + a.y * b.y;
    const sin = Math.abs(a.x * b.y - a.y * b.x);
    if (sin < SAME_WAY) return cos > 0 ? null : marginPx;
    // How far along the line its margin's edge crosses the far side of the other one.
    const along = Math.max((marginPx * cos + LINE_WIDTH / 2) / sin, 0);
    return Math.hypot(along, marginPx);
}
