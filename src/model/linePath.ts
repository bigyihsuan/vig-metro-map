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

/** Radius of a turn with no other turn on its inside, in cells: that of one between diagonal neighbors. */
const MIN_RADIUS = 1;

/**
 * The path of a line of some shape between two ends.
 *
 * A turn's arc has the given radius, or the largest that fits if that is
 * smaller, with straight legs for the rest of the way. A turn between ends in the
 * same row or column is straight.
 */
export function traceLine({ from, to }: LineEnds, shape: LineShape, maxRadius: number = MIN_RADIUS): LinePath {
    if (shape.kind === "straight" || inRowOrColumn(from, to)) return { from, to, arc: null };
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const radius = Math.min(Math.abs(dx), Math.abs(dy), maxRadius);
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

/**
 * The paths of lines drawn together, in their order.
 *
 * Turns are as tight as they can be while lines side by side stay the same
 * distance apart. A turn with no other just inside it has the minimum radius.
 * One that goes around another, a cell farther out on both legs, has a
 * radius one larger, so that both have the same center.
 */
export function traceLines(lines: readonly { ends: LineEnds; shape: LineShape }[]): LinePath[] {
    // Turns by where their corner is and which way their inside is from it.
    const turns = new Map<string, { fits: number; inside: string }[]>();
    const keys = lines.map(({ ends, shape }) => {
        const { arc } = traceLine(ends, shape, Infinity);
        if (!arc) return null;
        const { start, end, corner } = arc;
        const x = Math.sign(start.x + end.x - 2 * corner.x);
        const y = Math.sign(start.y + end.y - 2 * corner.y);
        const key = turnKey(corner, x, y);
        const turn = { fits: arc.radius, inside: turnKey({ x: corner.x + x, y: corner.y + y }, x, y) };
        turns.set(key, [...(turns.get(key) ?? []), turn]);
        return key;
    });

    const radii = new Map<string, number>();
    /** The radius for turns at a corner, if it fits. */
    const radiusAt = (key: string): number => {
        const known = radii.get(key);
        if (known !== undefined) return known;
        // Turns at the same corner have the same turns on their inside.
        const { inside } = turns.get(key)![0];
        const radius = turns.has(inside)
            ? Math.min(radiusAt(inside), Math.max(...turns.get(inside)!.map((t) => t.fits))) + 1
            : MIN_RADIUS;
        radii.set(key, radius);
        return radius;
    };
    return lines.map(({ ends, shape }, i) => {
        const key = keys[i];
        return traceLine(ends, shape, key === null ? undefined : radiusAt(key));
    });
}

/** Names a corner and the direction of its inside, the same for corners that differ only by rounding. */
function turnKey(corner: Position, x: number, y: number): string {
    // Adding 0 turns -0 into 0.
    const rounded = (n: number) => Math.round(n * 1e4) + 0;
    return `${rounded(corner.x)},${rounded(corner.y)},${x},${y}`;
}

/** The straight parts of a path, in order, leaving out any with no length. */
export function straightLegs({ from, to, arc }: LinePath): LineEnds[] {
    if (!arc) return [{ from, to }];
    return [
        { from, to: arc.start },
        { from: arc.end, to },
    ].filter((leg) => Math.hypot(leg.to.x - leg.from.x, leg.to.y - leg.from.y) > ROUNDING);
}
