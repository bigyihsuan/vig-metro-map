import { CELL_PX, DOTTED_TRANSFER_WIDTH, U_PX } from "../constants/units";
import { direction, ROUNDING } from "../model/linePath";
import { distance, type Position } from "../model/point";
import { arcLength, arcPoint, type TransferArc, type TransferPath } from "../model/transfer";

/** Radius of a transfer's corners, in cells. At one half, a corner turns within its own cell. */
const CORNER_RADIUS = 0.5;

/** An SVG path's coordinates for a position in cells. */
const at = (p: Position) => `${p.x * CELL_PX} ${p.y * CELL_PX}`;

/** SVG path data, in world pixels, for the middle of a transfer between bullets. */
export function transferPathData(path: Exclude<TransferPath, { kind: "blob" }>): string {
    if (path.kind === "thin") return path.strokes.map(strokeData).join(" ");
    const { from, to, bend } = path;
    if (bend === 0) return `M ${at(from)} L ${at(to)}`;
    const r = (distance(from, to) / 2 / Math.sin((Math.abs(bend) * Math.PI) / 180)) * CELL_PX;
    return `M ${at(from)} A ${r} ${r} 0 0 ${bend > 0 ? 1 : 0} ${at(to)}`;
}

/** From the center of one dot to that of the next, in cells: the gaps are as wide as the dots, as on the MTA map. */
const DOT_SPACING = (DOTTED_TRANSFER_WIDTH * 2) / CELL_PX;
/** From the center of a bullet to that of the nearest dot, in cells: clear of the bullet by half a dot. */
const DOT_MARGIN = (U_PX / 2 + DOTTED_TRANSFER_WIDTH) / CELL_PX;

/**
 * The centers of a dotted transfer's dots, in cells: evenly spaced from just outside
 * one bullet to just outside the other. One halfway if there is no room for more.
 */
export function transferDots(arc: TransferArc): Position[] {
    const length = arcLength(arc);
    const room = length - DOT_MARGIN * 2;
    const gaps = Math.round(room / DOT_SPACING);
    if (gaps < 1) return [arcPoint(arc, 0.5)];
    return Array.from({ length: gaps + 1 }, (_, i) => arcPoint(arc, (DOT_MARGIN + (room * i) / gaps) / length));
}

/** One stroke through points, each of its corners a right angle, rounded by a quarter circle. */
function strokeData(points: readonly Position[]): string {
    const last = points.length - 1;
    /** How much of the part between a point and the next a corner may take: half, if there is a corner at each end. */
    const room = (i: number) => distance(points[i], points[i + 1]) / (i > 0 && i + 1 < last ? 2 : 1);

    const commands = [`M ${at(points[0])}`];
    for (let i = 1; i < last; i++) {
        const [before, corner, after] = [points[i - 1], points[i], points[i + 1]];
        const radius = Math.min(CORNER_RADIUS, room(i - 1), room(i));
        if (radius < ROUNDING) {
            commands.push(`L ${at(corner)}`);
            continue;
        }
        const d1 = direction(before, corner);
        const d2 = direction(corner, after);
        const clockwise = d1.x * d2.y - d1.y * d2.x > 0;
        const start = { x: corner.x - d1.x * radius, y: corner.y - d1.y * radius };
        const end = { x: corner.x + d2.x * radius, y: corner.y + d2.y * radius };
        const r = radius * CELL_PX;
        commands.push(`L ${at(start)}`, `A ${r} ${r} 0 0 ${clockwise ? 1 : 0} ${at(end)}`);
    }
    commands.push(`L ${at(points[last])}`);
    return commands.join(" ");
}
