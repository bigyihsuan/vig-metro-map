import { CELL_PX, DOTTED_TRANSFER_WIDTH, U_PX } from "../constants/units";
import { splitWhereMet } from "../model/blob";
import { direction, ROUNDING, type LineEnds } from "../model/linePath";
import { distance, type Position } from "../model/point";
import { arcLength, arcPoint, type TransferArc, type TransferPath } from "../model/transfer";
import { CORNER_CENTER } from "./blobPathData";
import { spineOutlineData } from "./spineOutlineData";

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

/** How many straight parts stand in for a quarter circle in an outline. */
const CORNER_PARTS = 8;
/** How many straight parts stand in for each cell of an arc in an outline. */
const ARC_PARTS_PER_CELL = 4;

/** SVG path data, in world pixels, for the outline of a transfer, `aroundPx` from the middle of it. Curves are many short lines. */
export function transferOutlineData(path: TransferPath, aroundPx: number): string {
    if (path.kind === "blob") return spineOutlineData(path.spine, aroundPx, CORNER_CENTER);
    const strokes = path.kind === "thin" ? path.strokes.map(roundedPoints) : [arcPoints(path)];
    return spineOutlineData(splitWhereMet(strokes.flatMap(segmentsBetween)), aroundPx);
}

function segmentsBetween(points: readonly Position[]): LineEnds[] {
    return points.slice(1).map((to, i) => ({ from: points[i], to }));
}

function arcPoints(arc: TransferArc): Position[] {
    const parts = Math.max(Math.ceil(arcLength(arc) * ARC_PARTS_PER_CELL), 1);
    return Array.from({ length: parts + 1 }, (_, i) => arcPoint(arc, i / parts));
}

/** Points along a stroke, with several around each rounded corner. */
function roundedPoints(points: readonly Position[]): Position[] {
    const corners = strokeCorners(points).flatMap(({ corner, d1, d2, radius }) => {
        if (radius < ROUNDING) return [corner];
        return Array.from({ length: CORNER_PARTS + 1 }, (_, i) => {
            const turned = (i / CORNER_PARTS) * (Math.PI / 2);
            const [before, after] = [radius * (1 - Math.sin(turned)), radius * (1 - Math.cos(turned))];
            return {
                x: corner.x - d1.x * before + d2.x * after,
                y: corner.y - d1.y * before + d2.y * after,
            };
        });
    });
    return [points[0], ...corners, points[points.length - 1]];
}

/** A corner of a stroke, the ways into and out of it, and the radius it is rounded by, in cells. */
type StrokeCorner = { corner: Position; d1: Position; d2: Position; radius: number };

function strokeCorners(points: readonly Position[]): StrokeCorner[] {
    const last = points.length - 1;
    /** How much of the part between a point and the next a corner may take: half, if there is a corner at each end. */
    const room = (i: number) => distance(points[i], points[i + 1]) / (i > 0 && i + 1 < last ? 2 : 1);

    return points.slice(1, last).map((corner, i) => ({
        corner,
        d1: direction(points[i], corner),
        d2: direction(corner, points[i + 2]),
        radius: Math.min(CORNER_RADIUS, room(i), room(i + 1)),
    }));
}

/** One stroke through points, each of its corners a right angle, rounded by a quarter circle. */
function strokeData(points: readonly Position[]): string {
    const commands = [`M ${at(points[0])}`];
    for (const { corner, d1, d2, radius } of strokeCorners(points)) {
        if (radius < ROUNDING) {
            commands.push(`L ${at(corner)}`);
            continue;
        }
        const clockwise = d1.x * d2.y - d1.y * d2.x > 0;
        const start = { x: corner.x - d1.x * radius, y: corner.y - d1.y * radius };
        const end = { x: corner.x + d2.x * radius, y: corner.y + d2.y * radius };
        const r = radius * CELL_PX;
        commands.push(`L ${at(start)}`, `A ${r} ${r} 0 0 ${clockwise ? 1 : 0} ${at(end)}`);
    }
    commands.push(`L ${at(points[points.length - 1])}`);
    return commands.join(" ");
}
