import { CELL_PX } from "../constants/units";
import { direction, ROUNDING } from "../model/linePath";
import { distance, type Position } from "../model/point";
import type { TransferPath } from "../model/transfer";

/** Radius of a transfer's corners, in cells. At one half, a corner turns within its own cell. */
const CORNER_RADIUS = 0.5;

/** An SVG path's coordinates for a position in cells. */
const at = (p: Position) => `${p.x * CELL_PX} ${p.y * CELL_PX}`;

/** SVG path data, in world pixels, for the middle of a transfer between stations. */
export function transferPathData(path: TransferPath): string {
    return path.map(strokeData).join(" ");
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
