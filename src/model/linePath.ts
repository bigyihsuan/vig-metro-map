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
 *
 * A 135-degree turn has a diagonal leg and a straight one too, but doubles back.
 * There are up to six between two bullets, so it says which way both of its legs run.
 */
type LineShape = { kind: "straight" } | { kind: "turn"; first: Heading } | { kind: "turn45"; first: Leg } | SharpTurn;

/** A 135-degree turn. One of its headings is diagonal, and the other is not. */
type SharpTurn = { kind: "turn135"; first: Heading; last: Heading };

/** A diagonal, as seen on the map from left to right: down along (1, 1), or up along (1, -1). */
type Diagonal = "falling" | "rising";

/** Which way a straight run goes, in either direction along it. */
type Heading = Axis | Diagonal;

/** A leg of a 45- or 135-degree turn: the horizontal or vertical one, or the diagonal one. */
type Leg = "straight" | "diagonal";

/** Where a line's ends are on the map. */
type LineEnds = { from: Position; to: Position };

/** The curved part of a turn: a quarter circle, half of that for a 45-degree turn, or one and a half for a 135-degree one. */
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

export type { Diagonal, Heading, Leg, LineEnds, LinePath, LineShape, SharpTurn, TurnArc };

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

export function isDiagonal(heading: Heading): heading is Diagonal {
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
        case "turn135":
            return { ...shape, first: shape.last, last: shape.first };
    }
}

/** Whether two shapes are the same. */
export function sameShape(a: LineShape, b: LineShape): boolean {
    if (a.kind === "straight" || b.kind === "straight") return a.kind === b.kind;
    if (a.kind === "turn135" && b.kind === "turn135" && a.last !== b.last) return false;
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

/** A step along each heading. */
const HEADING_STEPS: Record<Heading, Position> = {
    horizontal: { x: 1, y: 0 },
    falling: { x: 1, y: 1 },
    vertical: { x: 0, y: 1 },
    rising: { x: 1, y: -1 },
};

/** How far apart two offsets point: zero if they are along the same line. */
function cross(a: Position, b: Position): number {
    return a.x * b.y - a.y * b.x;
}

/** Whether a straight line between two positions runs along a heading. */
function runsAlong(from: Position, to: Position, heading: Heading): boolean {
    return Math.abs(cross({ x: to.x - from.x, y: to.y - from.y }, HEADING_STEPS[heading])) < ROUNDING;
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
        case "turn135":
            return runsAlong(from, to, shape.first) || runsAlong(from, to, shape.last);
    }
}

/** Radius of a turn with no other turn on its inside, in cells: that of a 90-degree one between diagonal neighbors. */
const MIN_RADIUS = 1;
/** The same for a turn sharper than 90 degrees, as measured on the MTA map, where the A turns south of Broad Channel. */
const MIN_SHARP_RADIUS = 1.75;

/** The radius of a turn with no other turn on its inside, given its `reach` (see `TurnFrame`). */
function minRadius(reach: number): number {
    // It is 1 for a 90-degree turn.
    return reach > 1 + ROUNDING ? MIN_SHARP_RADIUS : MIN_RADIUS;
}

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
    const sin = cross(d1, d2);
    const dot = d1.x * d2.x + d1.y * d2.y;
    const side = Math.sign(sin);
    const n1 = { x: -d1.y * side, y: d1.x * side };
    const n2 = { x: -d2.y * side, y: d2.x * side };
    return {
        d1,
        d2,
        n1,
        n2,
        inside: { x: (n1.x + n2.x) / (1 + dot), y: (n1.y + n2.y) / (1 + dot) },
        // The tangent of half the angle turned by.
        reach: Math.abs(sin) / (1 + dot),
        clockwise: sin > 0,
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
    if (shape.kind === "turn135") {
        const [first, last] = [HEADING_STEPS[shape.first], HEADING_STEPS[shape.last]];
        const steps = cross({ x: dx, y: dy }, last) / cross(first, last);
        return { x: from.x + first.x * steps, y: from.y + first.y * steps };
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
 * The 135-degree turns between two positions, shortest way first. There are up
 * to six: of the four pairs of a horizontal or vertical leg and a diagonal one, all but
 * the one that makes a 45-degree turn, each with either leg first. Pairs
 * with nothing to turn are left out.
 */
export function sharpTurns(from: Position, to: Position): SharpTurn[] {
    return HEADINGS.flatMap((first) =>
        [turnHeading(first, 1), turnHeading(first, -1)].flatMap((last) => {
            const shape: SharpTurn = { kind: "turn135", first, last };
            if (runsStraight(from, to, shape)) return [];
            const corner = turnCorner({ from, to }, shape);
            if (turnFrame(from, corner, to).reach < 1) return [];
            return [{ shape, length: distance(from, corner) + distance(corner, to) }];
        }),
    )
        .sort((a, b) => (Math.abs(a.length - b.length) < ROUNDING ? 0 : a.length - b.length))
        .map(({ shape }) => shape);
}

/**
 * The path of a line of some shape between two ends.
 *
 * A turn's arc has the given radius, by default that of a turn on its own, or the largest that fits if that is
 * smaller, with straight legs for the rest of the way. It is straight where
 * there is nothing to turn (see `runsStraight`).
 */
export function traceLine({ from, to }: LineEnds, shape: LineShape, maxRadius?: number): LinePath {
    if (shape.kind === "straight" || runsStraight(from, to, shape)) return { from, to, arc: null };
    const corner = turnCorner({ from, to }, shape);
    const { d1, d2, reach, clockwise } = turnFrame(from, corner, to);
    const shortLeg = Math.min(distance(from, corner), distance(corner, to));
    const radius = Math.min(shortLeg / reach, maxRadius ?? minRadius(reach));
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
 * distance apart. A turn with no other just inside it has the minimum radius for its angle.
 * One that goes around another by the same angle, a cell farther out on both legs, has a
 * radius one larger, so that both have the same center.
 */
export function traceLines(lines: readonly { ends: LineEnds; shape: LineShape }[]): LinePath[] {
    // Turns by where their corner is and which way their inside is from it.
    const turns = new Map<string, { fits: number; min: number; inside: string }[]>();
    const keys = lines.map(({ ends, shape }) => {
        const { arc } = traceLine(ends, shape, Infinity);
        if (!arc) return null;
        const { corner } = arc;
        const { inside, reach } = turnFrame(arc.start, corner, arc.end);
        const key = turnKey(corner, inside);
        const insideCorner = { x: corner.x + inside.x, y: corner.y + inside.y };
        const turn = { fits: arc.radius, min: minRadius(reach), inside: turnKey(insideCorner, inside) };
        turns.set(key, [...(turns.get(key) ?? []), turn]);
        return key;
    });

    const radii = new Map<string, number>();
    /** The radius for turns at a corner, if it fits. */
    const radiusAt = (key: string): number => {
        const known = radii.get(key);
        if (known !== undefined) return known;
        // Turns at the same corner have the same angle, and the same turns on their inside.
        const { min, inside } = turns.get(key)![0];
        const radius = turns.has(inside)
            ? Math.min(radiusAt(inside), Math.max(...turns.get(inside)!.map((t) => t.fits))) + 1
            : min;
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
