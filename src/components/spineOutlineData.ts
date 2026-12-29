import { CELL_PX } from "../constants/units";
import { direction, ROUNDING, type LineEnds } from "../model/linePath";
import { distance, type Position } from "../model/point";

/** One side of a segment, followed from one of its ends to the other with the outline on the left. */
type Side = { from: Position; to: Position };

/** Sides that go straight on into each other, and the inner angle to the next run, clockwise from the way back: up to a full turn. */
type Run = { from: Position; to: Position; way: Position; length: number; angle: number };

/** An SVG path's coordinates for a position in cells. */
const at = (p: Position) => `${p.x * CELL_PX} ${p.y * CELL_PX}`;

/** The point some way along a direction from `p`, and some way to the left of that. */
const beside = (p: Position, way: Position, along: number, left: number): Position => ({
    x: p.x + way.x * along + way.y * left,
    y: p.y + way.y * along - way.x * left,
});

/**
 * SVG path data, in world pixels, for the outline of everything within `marginPx` of joined
 * segments, which only meet at their ends: one closed path around them, and one in each loop they
 * make, so that it can be dashed evenly.
 *
 * Its inner corners are rounded around centers `cornerCenter` cells from both
 * segments, if that is farther away than the margin and the segments are long enough. Where parts of the outline
 * run into each other for lack of room, the excess of it is always within the margin, to be masked.
 */
export function spineOutlineData(segments: readonly LineEnds[], marginPx: number, cornerCenter = 0): string {
    const margin = marginPx / CELL_PX;
    return loops(segments)
        .map((runs) => {
            const points = runs.flatMap((run, i) => cornerData(run, runs[(i + 1) % runs.length], margin, cornerCenter));
            return `M ${points.join(" ").replace(/^L /, "")} Z`;
        })
        .join(" ");
}

/** The outline's commands around the end of a run, starting with a line to there. */
function cornerData(run: Run, next: Run, margin: number, cornerCenter: number): string[] {
    const corner = run.to;
    const end = beside(corner, run.way, 0, margin);
    const start = beside(corner, next.way, 0, margin);
    const marginPx = margin * CELL_PX;
    if (run.angle > Math.PI) return [`L ${at(end)}`, `A ${marginPx} ${marginPx} 0 0 1 ${at(start)}`];

    const slope = Math.tan(run.angle / 2);
    const room = Math.min(run.length, next.length);
    const center = Math.min(cornerCenter, room * slope);
    const radius = center - margin;
    if (radius >= ROUNDING) {
        const along = center / slope;
        const r = radius * CELL_PX;
        return [
            `L ${at(beside(corner, run.way, -along, margin))}`,
            `A ${r} ${r} 0 0 0 ${at(beside(corner, next.way, along, margin))}`,
        ];
    }
    const along = margin / slope;
    if (along <= room) return [`L ${at(beside(corner, run.way, -along, margin))}`];
    // The two sides do not cross beside both segments, so go by way of the corner, which keeps within the margin.
    return [`L ${at(end)}`, `L ${at(corner)}`, `L ${at(start)}`];
}

/** The closed ways around the segments, along both sides of each. */
function loops(segments: readonly LineEnds[]): Run[][] {
    const points: Position[] = [];
    /** The same object for every position that is the same, but for rounding. */
    const pointAt = (p: Position): Position => {
        const known = points.find((q) => distance(p, q) < ROUNDING);
        if (!known) points.push(p);
        return known ?? p;
    };
    const sides: Side[] = [];
    for (const segment of segments) {
        const [from, to] = [pointAt(segment.from), pointAt(segment.to)];
        if (from === to || sides.some((s) => s.from === from && s.to === to)) continue;
        sides.push({ from, to }, { from: to, to: from });
    }

    const left = new Set(sides);
    const out: Run[][] = [];
    for (const first of sides) {
        if (!left.has(first)) continue;
        const loop: Run[] = [];
        let side = first;
        do {
            left.delete(side);
            const { next, angle } = nextSide(sides, side);
            loop.push({ ...side, way: direction(side.from, side.to), length: distance(side.from, side.to), angle });
            side = next;
        } while (side !== first);
        out.push(joinStraight(loop));
    }
    return out;
}

/** The side that the outline goes on along after another one: the first clockwise from the way back, which is that itself at a loose end. */
function nextSide(sides: readonly Side[], { from, to }: Side): { next: Side; angle: number } {
    const heading = (p: Position) => Math.atan2(p.y - to.y, p.x - to.x);
    const back = heading(from);
    const turn = (p: Position) => (p === from ? 2 * Math.PI : (heading(p) - back + 2 * Math.PI) % (2 * Math.PI));
    return sides
        .filter((s) => s.from === to)
        .map((next) => ({ next, angle: turn(next.to) }))
        .reduce((best, option) => (option.angle < best.angle ? option : best));
}

/** A loop with runs that go straight on into each other made one. */
function joinStraight(loop: readonly Run[]): Run[] {
    const straightOn = ({ angle }: Run) => Math.abs(angle - Math.PI) < ROUNDING;
    // Start after a corner, so that no run goes on past the end of the list. There is one, as the loop is closed.
    const start = loop.findLastIndex((run) => !straightOn(run)) + 1;
    const out: Run[] = [];
    let open: Run | undefined;
    for (const run of [...loop.slice(start), ...loop.slice(0, start)]) {
        open = open ? { ...open, to: run.to, length: open.length + run.length, angle: run.angle } : run;
        if (straightOn(run)) continue;
        out.push(open);
        open = undefined;
    }
    return out;
}
