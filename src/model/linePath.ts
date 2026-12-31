import { distance, type Axis, type Position } from "./point";

/**
 * How a line gets from one bullet to the other. Plain data.
 *
 * Two bullets have two 90-degree turns between them, so a turn says which
 * way it leaves the bullet the line starts at. It arrives at the other bullet
 * at a right angle to that. They have two more with both legs diagonal.
 *
 * They also have two 45-degree turns between them, each with a diagonal leg and a
 * straight one, horizontal or vertical, whichever way the bullets are farther
 * apart. Such a turn says which of the legs comes first.
 */
type LineShape = { kind: "straight" } | { kind: "turn"; first: Heading } | { kind: "turn45"; first: Leg };

/** A diagonal, as seen on the map from left to right: down along (1, 1), or up along (1, -1). */
type Diagonal = "falling" | "rising";

/** Which way a straight run goes, in either direction along it. */
type Heading = Axis | Diagonal;

/** A leg of a 45-degree turn: the horizontal or vertical one, or the diagonal one. */
type Leg = "straight" | "diagonal";

/** Where a line's ends are on the map. */
type LineEnds = { from: Position; to: Position };

/** The curved part of a turn: a quarter circle, or half of that for a 45-degree turn. */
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

export type { Diagonal, Heading, Leg, LineEnds, LinePath, LineShape, TurnArc };

export const STRAIGHT: LineShape = { kind: "straight" };

/** Every heading, each an eighth-turn (45 degrees) clockwise on screen from the one before. */
export const HEADINGS: readonly Heading[] = ["horizontal", "falling", "vertical", "rising"];

/** A heading turned `steps` eighth-turns (45 degrees each) clockwise; negative steps turn counterclockwise. */
export function turnHeading(heading: Heading, steps: number): Heading {
    const n = HEADINGS.length;
    return HEADINGS[(((HEADINGS.indexOf(heading) + steps) % n) + n) % n];
}

/** The heading at a right angle to this one. */
export function headingAcross(heading: Heading): Heading {
    return turnHeading(heading, 2);
}

function isDiagonal(heading: Heading): heading is Diagonal {
    return heading === "falling" || heading === "rising";
}

/** The other leg of a 45-degree turn. */
export function otherLeg(leg: Leg): Leg {
    return leg === "straight" ? "diagonal" : "straight";
}

/** The shape that takes the same way as `shape` from the other end: a turn's last leg comes first. */
export function reverseShape(shape: LineShape): LineShape {
    switch (shape.kind) {
        case "straight":
            return shape;
        case "turn":
            return { ...shape, first: headingAcross(shape.first) };
        case "turn45":
            return { ...shape, first: otherLeg(shape.first) };
    }
}

/** Whether two shapes are the same. */
export function sameShape(a: LineShape, b: LineShape): boolean {
    if (a.kind === "straight" || b.kind === "straight") return a.kind === b.kind;
    return a.kind === b.kind && a.first === b.first;
}

/** How far apart, in cells, two coordinates may be and still count as the same. Only forgives rounding. */
export const ROUNDING = 1e-6;

/** Whether two positions are in the same row or column, so that a turn from one axis to the other has nothing to turn. */
export function inRowOrColumn(a: Position, b: Position): boolean {
    return Math.min(Math.abs(a.x - b.x), Math.abs(a.y - b.y)) < ROUNDING;
}

/** Whether two positions are on a 45-degree line, so that a turn with a diagonal leg has nothing to turn. */
function onDiagonal(a: Position, b: Position): boolean {
    return Math.abs(Math.abs(a.x - b.x) - Math.abs(a.y - b.y)) < ROUNDING;
}

/** Whether a straight line between two positions is horizontal, vertical or at 45 degrees. */
export function isSnapped(a: Position, b: Position): boolean {
    return inRowOrColumn(a, b) || onDiagonal(a, b);
}

/**
 * The end of a straight line from `from` toward `to`, turned to the nearest
 * multiple of 45 degrees: the point nearest to `to` on the line in that direction.
 */
export function snapEnd(from: Position, to: Position): Position {
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const angle = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * (Math.PI / 4);
    // Whole steps along the direction, (1, 1) for a diagonal, so that no rounding takes the end off it.
    const x = Math.round(Math.cos(angle));
    const y = Math.round(Math.sin(angle));
    const along = (dx * x + dy * y) / (x * x + y * y);
    return { x: from.x + along * x, y: from.y + along * y };
}

/** Whether a line of this shape between two positions has nothing to turn, so that it is straight. */
export function runsStraight(from: Position, to: Position, shape: LineShape): boolean {
    switch (shape.kind) {
        case "straight":
            return true;
        case "turn":
            return isDiagonal(shape.first) ? onDiagonal(from, to) : inRowOrColumn(from, to);
        case "turn45":
            return isSnapped(from, to);
    }
}

/** Radius of a turn with no other turn on its inside, in cells: that of a 90-degree one between diagonal neighbors. */
const MIN_RADIUS = 1;

/** The unit vector from one position toward another. */
export function direction(from: Position, to: Position): Position {
    const length = Math.hypot(to.x - from.x, to.y - from.y) || 1;
    return { x: (to.x - from.x) / length, y: (to.y - from.y) / length };
}

/** Which way a turn goes. The vectors are unit vectors, except for `inside`. */
type TurnFrame = {
    /** Along the leg before the corner, and along the one after it. */
    d1: Position;
    d2: Position;
    /** At a right angle to each leg, toward the inside of the turn. */
    n1: Position;
    n2: Position;
    /** From the corner to that of a turn just inside this one: one cell in from both legs. */
    inside: Position;
    /** How far from the corner an arc of radius 1 starts and ends. */
    reach: number;
    clockwise: boolean;
};

/** Which way a turn at `corner` goes, on its way from `before` to `after`. */
export function turnFrame(before: Position, corner: Position, after: Position): TurnFrame {
    const d1 = direction(before, corner);
    const d2 = direction(corner, after);
    const cross = d1.x * d2.y - d1.y * d2.x;
    const dot = d1.x * d2.x + d1.y * d2.y;
    const side = Math.sign(cross);
    const n1 = { x: -d1.y * side, y: d1.x * side };
    const n2 = { x: -d2.y * side, y: d2.x * side };
    return {
        d1,
        d2,
        n1,
        n2,
        inside: { x: (n1.x + n2.x) / (1 + dot), y: (n1.y + n2.y) / (1 + dot) },
        // The tangent of half the angle turned by.
        reach: Math.abs(cross) / (1 + dot),
        clockwise: cross > 0,
    };
}

/** Where the two legs of a turn meet. */
function turnCorner({ from, to }: LineEnds, shape: Exclude<LineShape, { kind: "straight" }>): Position {
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    if (shape.kind === "turn") {
        switch (shape.first) {
            case "horizontal":
                return { x: to.x, y: from.y };
            case "vertical":
                return { x: from.x, y: to.y };
            // The way between the ends is so far along one diagonal, and the rest along the other.
            case "falling":
                return { x: from.x + (dx + dy) / 2, y: from.y + (dx + dy) / 2 };
            case "rising":
                return { x: from.x + (dx - dy) / 2, y: from.y - (dx - dy) / 2 };
        }
    }
    // The diagonal leg goes all of the shorter way, and the straight one the rest of the longer way.
    const diagonal = Math.min(Math.abs(dx), Math.abs(dy));
    const [x, y] = [Math.sign(dx) * diagonal, Math.sign(dy) * diagonal];
    const horizontal = Math.abs(dx) > Math.abs(dy);
    if (shape.first === "straight") {
        return horizontal ? { x: to.x - x, y: from.y } : { x: from.x, y: to.y - y };
    }
    return horizontal ? { x: from.x + x, y: to.y } : { x: to.x, y: from.y + y };
}

/**
 * The path of a line of some shape between two ends.
 *
 * A turn's arc has the given radius, or the largest that fits if that is
 * smaller, with straight legs for the rest of the way. It is straight where
 * there is nothing to turn (see `runsStraight`).
 */
export function traceLine({ from, to }: LineEnds, shape: LineShape, maxRadius: number = MIN_RADIUS): LinePath {
    if (shape.kind === "straight" || runsStraight(from, to, shape)) return { from, to, arc: null };
    const corner = turnCorner({ from, to }, shape);
    const { d1, d2, reach, clockwise } = turnFrame(from, corner, to);
    const shortLeg = Math.min(distance(from, corner), distance(corner, to));
    const radius = Math.min(shortLeg / reach, maxRadius);
    const length = radius * reach;
    return {
        from,
        to,
        arc: {
            start: { x: corner.x - d1.x * length, y: corner.y - d1.y * length },
            end: { x: corner.x + d2.x * length, y: corner.y + d2.y * length },
            corner,
            radius,
            clockwise,
        },
    };
}

/**
 * The paths of lines drawn together, in their order.
 *
 * Turns are as tight as they can be while lines side by side stay the same
 * distance apart. A turn with no other just inside it has the minimum radius.
 * One that goes around another by the same angle, a cell farther out on both legs, has a
 * radius one larger, so that both have the same center.
 */
export function traceLines(lines: readonly { ends: LineEnds; shape: LineShape }[]): LinePath[] {
    // Turns by where their corner is and which way their inside is from it.
    const turns = new Map<string, { fits: number; inside: string }[]>();
    const keys = lines.map(({ ends, shape }) => {
        const { arc } = traceLine(ends, shape, Infinity);
        if (!arc) return null;
        const { corner } = arc;
        const { inside } = turnFrame(arc.start, corner, arc.end);
        const key = turnKey(corner, inside);
        const insideCorner = { x: corner.x + inside.x, y: corner.y + inside.y };
        const turn = { fits: arc.radius, inside: turnKey(insideCorner, inside) };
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

/**
 * Names a corner and its inside (see `TurnFrame`), the same for ones that differ only by
 * rounding. The inside tells apart every two turns at a corner, but not the two ways along one.
 */
function turnKey(corner: Position, inside: Position): string {
    // Adding 0 turns -0 into 0.
    const rounded = (n: number) => Math.round(n * 1e4) + 0;
    return [corner.x, corner.y, inside.x, inside.y].map(rounded).join(",");
}

/** The straight parts of a path, in order, leaving out any with no length. */
export function straightLegs({ from, to, arc }: LinePath): LineEnds[] {
    if (!arc) return [{ from, to }];
    return [
        { from, to: arc.start },
        { from: arc.end, to },
    ].filter((leg) => Math.hypot(leg.to.x - leg.from.x, leg.to.y - leg.from.y) > ROUNDING);
}
