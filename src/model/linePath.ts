import { otherAxis, type Axis, type Position } from "./point";

/**
 * How a line gets from one bullet to the other. Plain data.
 *
 * Two bullets have two 90-degree turns between them, so a turn says which
 * way it leaves the bullet the line starts at. It arrives at the other bullet
 * at a right angle to that.
 */
type LineShape = { kind: "straight" } | { kind: "turn"; first: Axis };

/** Where a line's ends are on the map. */
type LineEnds = { from: Position; to: Position };

/** The curved part of a turn: a quarter circle. */
type TurnArc = {
    start: Position;
    end: Position;
    /** Where the turn's legs would meet if it were not rounded. */
    corner: Position;
    /** In cells, to the middle of the line. */
    radius: number;
    /** Whether it turns clockwise, as seen on the map, on the way from `from` to `to`. */
    clockwise: boolean;
};

/**
 * Where a line runs on the map. With an arc, it goes straight from `from` to the arc's
 * start, around the arc, and straight on to `to`; either straight leg may
 * have no length. Without one, it is straight.
 */
type LinePath = LineEnds & { arc: TurnArc | null };

export type { LineEnds, LinePath, LineShape, TurnArc };

export const STRAIGHT: LineShape = { kind: "straight" };

/** The shape that takes the same way as `shape` from the other end: a turn ends at a right angle to how it starts. */
export function reverseShape(shape: LineShape): LineShape {
    return shape.kind === "turn" ? { ...shape, first: otherAxis(shape.first) } : shape;
}

/** Whether two shapes are the same. */
export function sameShape(a: LineShape, b: LineShape): boolean {
    return a.kind === "turn" ? b.kind === "turn" && a.first === b.first : b.kind === "straight";
}

/** How far apart, in cells, two coordinates may be and still count as the same. Only forgives rounding. */
export const ROUNDING = 1e-6;

/** Whether two positions are in the same row or column, so that a turn between them has nothing to turn. */
export function inRowOrColumn(a: Position, b: Position): boolean {
    return Math.min(Math.abs(a.x - b.x), Math.abs(a.y - b.y)) < ROUNDING;
}

/**
 * The path of a line of some shape between two ends.
 *
 * A turn's arc has the largest radius that fits, leaving a straight leg on
 * the longer side only. This gives lines that run side by side
 * arcs around the same center, so they stay the same distance apart all the
 * way. A turn between ends in the same row or column is straight.
 */
export function traceLine({ from, to }: LineEnds, shape: LineShape): LinePath {
    if (shape.kind === "straight" || inRowOrColumn(from, to)) return { from, to, arc: null };
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const radius = Math.min(Math.abs(dx), Math.abs(dy));
    const [x, y] = [Math.sign(dx) * radius, Math.sign(dy) * radius];
    const horizontal = shape.first === "horizontal";
    const corner = horizontal ? { x: to.x, y: from.y } : { x: from.x, y: to.y };
    return {
        from,
        to,
        arc: {
            start: horizontal ? { x: corner.x - x, y: corner.y } : { x: corner.x, y: corner.y - y },
            end: horizontal ? { x: corner.x, y: corner.y + y } : { x: corner.x + x, y: corner.y },
            corner,
            radius,
            clockwise: dx * dy > 0 === horizontal,
        },
    };
}

/** The straight parts of a path, in order, leaving out any with no length. */
export function straightLegs({ from, to, arc }: LinePath): LineEnds[] {
    if (!arc) return [{ from, to }];
    return [
        { from, to: arc.start },
        { from: arc.end, to },
    ].filter((leg) => Math.hypot(leg.to.x - leg.from.x, leg.to.y - leg.from.y) > ROUNDING);
}
