import { direction, ROUNDING, traceLine, type LineEnds } from "./linePath";
import { distance, type Position } from "./point";
import { bulletPositions, stationTransferBars, type Station } from "./station";

/**
 * How far to the side of a horizontal, vertical or 45-degree line two bullets may be, in cells, and still be
 * joined straight. The line is then at a slight slant, as at Jackson Hts on the MTA map.
 */
const ALIGNED_WITHIN = 0.5;

/** The eight ways that are horizontal, vertical or at 45 degrees, as unit vectors. */
const WAYS: readonly Position[] = Array.from({ length: 8 }, (_, i) => ({
    x: Math.cos((i * Math.PI) / 4),
    y: Math.sin((i * Math.PI) / 4),
}));

/** A bullet, and which ways its station's bullets run, as unit vectors. None if it is the station's only bullet. */
type SpineBullet = { position: Position; runs: readonly Position[] };

/** Stations that are joined already. */
type Group = { bullets: readonly SpineBullet[]; segments: readonly LineEnds[] };

/** A way to join two groups. The one of the lowest rank is taken, and of those, the shortest. */
type Join = { rank: number; length: number; segments: () => LineEnds[] };

/** Ranks of joins, best first. */
const Rank = {
    /** Straight between two bullets, on along the row of either one's station. */
    ALONG_ROW: 0,
    /** From a bullet to the side of what is joined already, at a right angle: a branch. */
    BRANCH: 1,
    /** Straight between two bullets, across the rows of both. */
    STRAIGHT: 2,
    /** With a 45-degree turn between two bullets. */
    TURN: 3,
} as const;

/**
 * The line that a blob around some stations is drawn along: straight segments through all of
 * their bullets, without gaps. Segments only meet at their ends.
 *
 * Each station's own bullets are joined as its transfer bars join them. The
 * stations are then joined two groups at a time, by the best join there is
 * (see `Rank`), so that rows of bullets go on into each other before anything branches off them.
 */
export function blobSpine(stations: readonly Station[]): LineEnds[] {
    let groups: Group[] = stations.map((station) => {
        const segments = stationTransferBars(station).map(({ from, to }) => ({ from, to }));
        const runs = segments.map(({ from, to }) => direction(from, to));
        return { bullets: bulletPositions(station).map((position) => ({ position, runs })), segments };
    });
    while (groups.length > 1) {
        let best: { a: Group; b: Group; join: Join } | undefined;
        for (const [i, a] of groups.entries()) {
            for (const b of groups.slice(i + 1)) {
                for (const join of joinsBetween(a, b)) {
                    if (!best || isBetter(join, best.join)) best = { a, b, join };
                }
            }
        }
        if (!best) break;
        const { a, b, join } = best;
        const joined = {
            bullets: [...a.bullets, ...b.bullets],
            segments: [...a.segments, ...b.segments, ...join.segments()],
        };
        groups = groups.filter((g) => g !== b).map((g) => (g === a ? joined : g));
    }
    return splitWhereMet(groups.flatMap((g) => g.segments));
}

function isBetter(a: Join, b: Join): boolean {
    // Allow for rounding, so that a tie goes to the first.
    return a.rank !== b.rank ? a.rank < b.rank : a.length < b.length - ROUNDING;
}

function joinsBetween(a: Group, b: Group): Join[] {
    return [
        ...a.bullets.flatMap((from) => b.bullets.map((to) => bulletJoin(from, to))),
        ...a.bullets.flatMap((bullet) => branches(bullet, b.segments)),
        ...b.bullets.flatMap((bullet) => branches(bullet, a.segments)),
    ];
}

/** The join between two bullets. */
function bulletJoin(from: SpineBullet, to: SpineBullet): Join {
    const [p, q] = [from.position, to.position];
    const length = distance(p, q);
    const way = alignedWay(p, q);
    if (!way) return { rank: Rank.TURN, length, segments: () => turnBetween(from, to) };
    // A lone bullet has no row, so any way will do.
    const goesOn = [from, to].some(({ runs }) => runs.length === 0 || runsAlong(runs, way));
    return { rank: goesOn ? Rank.ALONG_ROW : Rank.STRAIGHT, length, segments: () => [{ from: p, to: q }] };
}

/** The joins from a bullet at a right angle to those of the segments that it is beside. */
function branches({ position }: SpineBullet, segments: readonly LineEnds[]): Join[] {
    return segments.flatMap((segment) => {
        const { along, length } = placeOn(position, segment);
        if (along < ROUNDING || along > length - ROUNDING) return [];
        const way = direction(segment.from, segment.to);
        const foot = { x: segment.from.x + way.x * along, y: segment.from.y + way.y * along };
        return [
            {
                rank: Rank.BRANCH,
                length: distance(position, foot),
                segments: () => [{ from: position, to: foot }],
            },
        ];
    });
}

/** The horizontal, vertical or 45-degree way from one position to another, or null if it is none of them. */
function alignedWay(from: Position, to: Position): Position | null {
    const [dx, dy] = [to.x - from.x, to.y - from.y];
    const off = (way: Position) => (dx * way.x + dy * way.y > 0 ? Math.abs(dx * way.y - dy * way.x) : Infinity);
    const nearest = WAYS.reduce((best, way) => (off(way) < off(best) - ROUNDING ? way : best));
    return off(nearest) <= ALIGNED_WITHIN ? nearest : null;
}

/** Whether one of a station's runs goes a certain way, or the opposite one. */
function runsAlong(runs: readonly Position[], way: Position): boolean {
    return runs.some((run) => Math.abs(run.x * way.y - run.y * way.x) < ROUNDING);
}

/** The two legs of a 45-degree turn between two bullets, in the order that goes on along more of their rows. */
function turnBetween(from: SpineBullet, to: SpineBullet): LineEnds[] {
    const [p, q] = [from.position, to.position];
    const [straight, diagonal] = (["straight", "diagonal"] as const).map((first) => {
        const { arc } = traceLine({ from: p, to: q }, { kind: "turn45", first });
        if (!arc) return { legs: [{ from: p, to: q }], rows: 0 };
        const { corner } = arc;
        const rows =
            Number(runsAlong(from.runs, direction(p, corner))) + Number(runsAlong(to.runs, direction(corner, q)));
        return {
            legs: [
                { from: p, to: corner },
                { from: corner, to: q },
            ],
            rows,
        };
    });
    return (diagonal.rows > straight.rows ? diagonal : straight).legs;
}

/** Where a position is beside a segment: how far along it from its start, and how far off it. */
function placeOn(p: Position, { from, to }: LineEnds): { along: number; off: number; length: number } {
    const way = direction(from, to);
    const [dx, dy] = [p.x - from.x, p.y - from.y];
    return {
        along: dx * way.x + dy * way.y,
        off: Math.abs(dx * way.y - dy * way.x),
        length: distance(from, to),
    };
}

/** The segments, with each divided wherever another one ends on it. */
export function splitWhereMet(segments: readonly LineEnds[]): LineEnds[] {
    const ends = segments.flatMap(({ from, to }) => [from, to]);
    return segments.flatMap((segment) => {
        const stops = ends
            .map((p) => ({ p, ...placeOn(p, segment) }))
            .filter(({ along, off, length }) => off < ROUNDING && along > ROUNDING && along < length - ROUNDING)
            .sort((a, b) => a.along - b.along)
            .filter((stop, i, all) => i === 0 || stop.along - all[i - 1].along > ROUNDING)
            .map(({ p }) => p);
        const points = [segment.from, ...stops, segment.to];
        return points.slice(1).map((to, i) => ({ from: points[i], to }));
    });
}
