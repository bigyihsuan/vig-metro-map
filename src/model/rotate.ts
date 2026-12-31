import type { MapDocument } from "./document";
import { otherLeg, turnHeading, type LineShape } from "./linePath";
import { transformStations } from "./move";
import { distance, type Point, type Position } from "./point";
import { bulletPositions, isDiagonalStation, type Station } from "./station";
import { turnTrunk } from "./transfer";

/** Eighth-turns (45 degrees each) in a full turn. */
const STEPS_PER_TURN = 8;

/**
 * `p` turned `steps` eighth-turns (45 degrees each) clockwise on screen about
 * `pivot`; negative steps turn counterclockwise.
 *
 * This is a ring rotation: a cell `r` cells from the pivot, along a row,
 * column or diagonal or anywhere between, lies on the square ring of cells
 * at that distance, and each step slides it `r` cells along the ring. A
 * horizontal, vertical or 45-degree line out from the pivot turns exactly 45
 * degrees a step and keeps its length, and two steps are exactly a
 * right-angle turn for any cell.
 */
export function rotatePoint(p: Point, pivot: Point, steps: number): Point {
    const dx = p.x - pivot.x;
    const dy = p.y - pivot.y;
    const r = Math.max(Math.abs(dx), Math.abs(dy));
    if (r === 0) return p;
    const perimeter = STEPS_PER_TURN * r;
    const t = mod(ringIndex(dx, dy, r) + steps * r, perimeter);
    const out = ringCell(t, r);
    return { x: pivot.x + out.x, y: pivot.y + out.y };
}

/**
 * The position of an offset on its ring, counted clockwise on screen from the
 * ring's top-left corner: along the top edge, down the right, back along the
 * bottom, and up the left.
 */
function ringIndex(dx: number, dy: number, r: number): number {
    if (dy === -r) return dx + r;
    if (dx === r) return 2 * r + (dy + r);
    if (dy === r) return 4 * r + (r - dx);
    return 6 * r + (r - dy);
}

/** The offset at a position on the ring of radius `r`, the inverse of `ringIndex`. */
function ringCell(t: number, r: number): Point {
    if (t < 2 * r) return { x: t - r, y: -r };
    if (t < 4 * r) return { x: r, y: t - 3 * r };
    if (t < 6 * r) return { x: 5 * r - t, y: r };
    return { x: -r, y: 7 * r - t };
}

/**
 * The document with the stations whose IDs are in `ids` turned `steps`
 * eighth-turns clockwise about `pivot`, or null if a bullet would overlap a
 * bullet of a station outside the group, or another of the group's bullets.
 *
 * Each station turns as a whole, so it keeps its shape: its anchor goes around
 * the pivot (see `rotatePoint`), and its bullets turn about the anchor, exactly
 * 45 degrees a step at the same distance. Labels do not turn: each keeps its
 * offset from its station's anchor, moving as far as the anchor does. Lines
 * and transfers between the stations turn with them, as far as they can (see `turnLines` and `turnTransfers`).
 * A whole number of turns changes nothing.
 */
export function rotateStations(
    doc: MapDocument,
    ids: ReadonlySet<string>,
    pivot: Point,
    steps: number,
): MapDocument | null {
    if (mod(steps, STEPS_PER_TURN) === 0) return doc;
    // The lines first, so that they are divided at the bullets on their new way.
    return transformStations(turnTransfers(turnLines(doc, ids, steps), ids, steps), ids, (station) =>
        turnStation(station, pivot, steps),
    );
}

/** The document with the lines that both start and end in the group turned with it (see `turnShape`). */
function turnLines(doc: MapDocument, ids: ReadonlySet<string>, steps: number): MapDocument {
    const bullets = new Set(doc.stations.filter((s) => ids.has(s.id)).flatMap((s) => s.bullets.map((b) => b.id)));
    const lines = doc.lines.map((line) =>
        bullets.has(line.from) && bullets.has(line.to) ? { ...line, shape: turnShape(line.shape, steps) } : line,
    );
    return { ...doc, lines };
}

/**
 * A line's shape turned `steps` eighth-turns clockwise. A 90-degree turn starts
 * along a heading turned as far. Every eighth makes the straight leg of a 45-degree
 * turn diagonal and its diagonal one straight, so after an odd number of them it starts with the other.
 * Both headings of a 135-degree turn turn as far.
 */
function turnShape(shape: LineShape, steps: number): LineShape {
    switch (shape.kind) {
        case "straight":
            return shape;
        case "turn":
            return { ...shape, first: turnHeading(shape.first, steps) };
        case "turn45":
            return mod(steps, 2) === 1 ? { ...shape, first: otherLeg(shape.first) } : shape;
        case "turn135":
            return { ...shape, first: turnHeading(shape.first, steps), last: turnHeading(shape.last, steps) };
    }
}

/**
 * The document with the thin transfers whose bullets are all in the group turned with it, by
 * whole right angles. After an odd number of eighths they run as they did, as they cannot run diagonally.
 * Dotted transfers need no change, as their bend goes by where their bullets are.
 */
function turnTransfers(doc: MapDocument, ids: ReadonlySet<string>, steps: number): MapDocument {
    const eighths = mod(steps, STEPS_PER_TURN);
    if (eighths % 2 === 1) return doc;
    const bullets = new Set(doc.stations.filter((s) => ids.has(s.id)).flatMap((s) => s.bullets.map((b) => b.id)));
    const transfers = doc.transfers.map((transfer) =>
        transfer.kind === "thin" && transfer.bullets.every((id) => bullets.has(id))
            ? { ...transfer, trunk: turnTrunk(transfer.trunk, eighths / 2) }
            : transfer,
    );
    return { ...doc, transfers };
}

/** A station turned about a pivot, without regard to what is in the way. */
function turnStation(station: Station, pivot: Point, steps: number): Station {
    const { anchor, label } = station;
    const to = rotatePoint(anchor, pivot, steps);
    const diagonal = isDiagonalStation(station);
    return {
        ...station,
        label: { ...label, point: { x: label.point.x + to.x - anchor.x, y: label.point.y + to.y - anchor.y } },
        anchor: to,
        bullets: station.bullets.map((b) => {
            const offset = turnSlot({ x: b.point.x - anchor.x, y: b.point.y - anchor.y }, diagonal, steps);
            return { ...b, point: { x: to.x + offset.x, y: to.y + offset.y } };
        }),
    };
}

/**
 * A slot's offset from its station's anchor, turned `steps` eighth-turns
 * clockwise. `diagonal` says whether the station is diagonal to begin with; each
 * step changes whether it is. Exact, and undone by turning back.
 */
function turnSlot(offset: Point, diagonal: boolean, steps: number): Point {
    let { x, y } = offset;
    for (let i = mod(steps, STEPS_PER_TURN); i > 0; i--) {
        // A 45-degree turn that also stretches by sqrt(2): one slot along a row is one along a
        // diagonal, (1, 0) to (1, 1). Back from a diagonal, (1, 1) goes to (0, 2), so it is halved.
        const divisor = diagonal ? 2 : 1;
        [x, y] = [(x - y) / divisor, (x + y) / divisor];
        diagonal = !diagonal;
    }
    return { x, y };
}

/**
 * The turn, in eighth-turns clockwise from 0 to 7, that makes the group point
 * toward `toward` from `pivot`. The group points along its hand: its bullet
 * farthest from the pivot, the first in document order on a tie; the turn
 * that puts the hand closest in direction to `toward` wins. 0 if `toward` or
 * the hand is on the pivot, or the group has no bullets.
 */
export function stepsToward(doc: MapDocument, ids: ReadonlySet<string>, pivot: Point, toward: Position): number {
    let hand: { station: Station; bullet: number } | undefined;
    let far = 0;
    for (const station of doc.stations) {
        if (!ids.has(station.id)) continue;
        for (const [bullet, p] of bulletPositions(station).entries()) {
            const d = distance(p, pivot);
            // Allow for rounding, so that a tie goes to the first.
            if (d > far + 1e-9) {
                hand = { station, bullet };
                far = d;
            }
        }
    }
    if (!hand || distance(toward, pivot) === 0) return 0;

    const target = Math.atan2(toward.y - pivot.y, toward.x - pivot.x);
    let best = 0;
    let bestGap = Infinity;
    for (let steps = 0; steps < STEPS_PER_TURN; steps++) {
        const p = bulletPositions(turnStation(hand.station, pivot, steps))[hand.bullet];
        if (distance(p, pivot) < 1e-9) continue;
        const gap = angleGap(Math.atan2(p.y - pivot.y, p.x - pivot.x), target);
        if (gap < bestGap - 1e-9) {
            best = steps;
            bestGap = gap;
        }
    }
    return best;
}

/** The smaller angle between two directions, in radians. */
function angleGap(a: number, b: number): number {
    const d = mod(a - b, 2 * Math.PI);
    return Math.min(d, 2 * Math.PI - d);
}

function mod(n: number, m: number): number {
    return ((n % m) + m) % m;
}
