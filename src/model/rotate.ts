import type { MapDocument } from "./document";
import { transformStations } from "./move";
import type { Point } from "./point";
import { stationRoot, type Station } from "./station";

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
 * eighth-turns clockwise about `pivot`, or null if a bullet would land on a
 * bullet of a station outside the group, or two of the group's bullets on one cell.
 *
 * Each station turns as a whole, so it keeps its shape: its root bullet (see
 * `stationRoot`) goes around the pivot (see `rotatePoint`), and its other
 * bullets turn about the root, each arm of a line or L exactly 45 degrees a
 * step. Labels do not turn: each keeps its offset from its station's root,
 * moving as far as the root does. A whole number of turns changes nothing.
 */
export function rotateStations(
    doc: MapDocument,
    ids: ReadonlySet<string>,
    pivot: Point,
    steps: number,
): MapDocument | null {
    if (mod(steps, STEPS_PER_TURN) === 0) return doc;
    return transformStations(doc, ids, (station) => {
        const turn = stationTurn(station, pivot, steps);
        return {
            ...station,
            label: { ...station.label, point: turn.translate(station.label.point) },
            bullets: station.bullets.map((b) => ({ ...b, point: turn.bullet(b.point) })),
        };
    });
}

/** How one station turns about a pivot: where its bullets go, and how far its root moves. */
function stationTurn(station: Station, pivot: Point, steps: number) {
    const root = stationRoot(station).point;
    const rootTo = rotatePoint(root, pivot, steps);
    const translate = (p: Point): Point => ({ x: p.x + rootTo.x - root.x, y: p.y + rootTo.y - root.y });
    return { translate, bullet: (p: Point) => translate(rotatePoint(p, root, steps)) };
}

/**
 * The turn, in eighth-turns clockwise from 0 to 7, that makes the group point
 * toward `toward` from `pivot`. The group points along its hand: its bullet
 * farthest from the pivot, the first in document order on a tie; the turn
 * that puts the hand closest in direction to `toward` wins. 0 if `toward` or
 * the hand is on the pivot, or the group has no bullets.
 */
export function stepsToward(doc: MapDocument, ids: ReadonlySet<string>, pivot: Point, toward: Point): number {
    let hand: { station: Station; point: Point } | undefined;
    let far = 0;
    for (const station of doc.stations) {
        if (!ids.has(station.id)) continue;
        for (const { point } of station.bullets) {
            const d = (point.x - pivot.x) ** 2 + (point.y - pivot.y) ** 2;
            if (d > far) {
                hand = { station, point };
                far = d;
            }
        }
    }
    if (!hand || samePoint(toward, pivot)) return 0;

    const target = Math.atan2(toward.y - pivot.y, toward.x - pivot.x);
    let best = 0;
    let bestGap = Infinity;
    for (let steps = 0; steps < STEPS_PER_TURN; steps++) {
        const p = stationTurn(hand.station, pivot, steps).bullet(hand.point);
        if (samePoint(p, pivot)) continue;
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

function samePoint(a: Point, b: Point): boolean {
    return a.x === b.x && a.y === b.y;
}
