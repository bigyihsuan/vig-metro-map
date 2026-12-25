import { v4 as uuidv4 } from "uuid";
import type { Bullet } from "./bullet";
import type { MapDocument } from "./document";
import { getBullet, getBulletStation } from "./elementRef";
import { distance, type Position } from "./point";
import { bulletPositions, slotPosition } from "./station";

/**
 * A straight line between two bullets. Its ends are the bullets' IDs, not
 * positions, so it follows them when they move. Plain data.
 */
type Line = {
    /** Stable unique ID (UUID v4), for referring to the line across edits. */
    id: string;
    /** Hex color. */
    color: string;
    /** ID of the bullet the line starts at. */
    from: string;
    /** ID of the bullet the line ends at. */
    to: string;
};

/** Where a line's ends are on the map. */
type LineEnds = { from: Position; to: Position };

export type { Line, LineEnds };

/** A line between two bullets, to begin with in the color of the one it starts at. */
export function createLine(from: Bullet, to: Bullet): Line {
    return { id: uuidv4(), color: from.color, from: from.id, to: to.id };
}

/**
 * Whether a new line may join two bullets: they are different bullets with the
 * same symbol, and lines do not already join them all the way along the
 * straight path between them.
 */
export function canConnect(doc: MapDocument, a: Bullet, b: Bullet): boolean {
    return addLine(doc, createLine(a, b)) !== doc;
}

/**
 * The document with a new line added, divided at each bullet of the same symbol
 * on its way (see `splitLines`). Parts of the way that lines already cover keep
 * the lines they have. Unchanged if they cover all of it, or if the line's
 * bullets are missing, the same, or of different symbols.
 */
export function addLine(doc: MapDocument, line: Line): MapDocument {
    if (line.from === line.to) return doc;
    const placed = placedBullets(doc);
    const path = linePath(placed, line);
    if (!path) return doc;
    // Divide the lines already there first, so any that this one would overlap show up as its parts.
    const stations = new Set(placed.filter((p) => path.includes(p.bullet.id)).map((p) => p.bullet.station));
    const divided = splitLines(doc, stations);
    const parts = missingParts(line, path, divided.lines);
    return parts.length > 0 ? { ...divided, lines: [...divided.lines, ...parts] } : doc;
}

/**
 * The document with lines divided at the bullets on them: a line that passes
 * exactly through the center of a bullet with its symbol becomes a line to that
 * bullet and one from it. A part that would lie on another line between
 * the same two bullets is left out.
 *
 * Only looks at what the stations with these IDs could have changed by being
 * placed: lines that end at their bullets, and lines their bullets are on.
 */
export function splitLines(doc: MapDocument, stations: ReadonlySet<string>): MapDocument {
    const placed = placedBullets(doc);
    const touched = new Set(placed.filter((p) => stations.has(p.bullet.station)).map((p) => p.bullet.id));
    let lines = doc.lines;
    for (const line of doc.lines) {
        const path = linePath(placed, line);
        if (!path || path.length === 2 || !path.some((id) => touched.has(id))) continue;
        const i = lines.indexOf(line);
        const others = lines.toSpliced(i, 1);
        lines = others.toSpliced(i, 0, ...missingParts(line, path, others));
    }
    return lines === doc.lines ? doc : { ...doc, lines };
}

/**
 * The lines already joining each two consecutive bullets on a line's way,
 * whether or not the line itself is in the document.
 */
export function linesAlong(doc: MapDocument, line: Line): Line[] {
    const path = linePath(placedBullets(doc), line) ?? [];
    return doc.lines.filter((l) => path.slice(1).some((to, i) => joins(l, path[i], to)));
}

type PlacedBullet = { bullet: Bullet; position: Position };

function placedBullets(doc: MapDocument): PlacedBullet[] {
    return doc.stations.flatMap((station) => {
        const positions = bulletPositions(station);
        return station.bullets.map((bullet, i) => ({ bullet, position: positions[i] }));
    });
}

/** How far off a line, in cells, a bullet's center may be and still be on it. Only forgives rounding. */
const ON_LINE = 1e-6;

/**
 * The IDs of the bullets a line goes through, in order: its ends, and those of
 * the same symbol between them. Null if an end is missing or the ends' symbols differ.
 */
function linePath(placed: readonly PlacedBullet[], line: Line): string[] | null {
    const from = placed.find((p) => p.bullet.id === line.from);
    const to = placed.find((p) => p.bullet.id === line.to);
    if (!from || !to || from.bullet.symbol !== to.bullet.symbol) return null;
    const sameSymbol = placed.filter(({ bullet }) => bullet.symbol === from.bullet.symbol);
    return bulletsBetween(sameSymbol, from, to).map((bullet) => bullet.id);
}

/**
 * The bullets a straight line between two bullets passes exactly through the
 * center of, whatever their symbols, in order and with its ends. Empty if an end is missing.
 */
export function bulletsOnWay(doc: MapDocument, fromId: string, toId: string): Bullet[] {
    const placed = placedBullets(doc);
    const from = placed.find((p) => p.bullet.id === fromId);
    const to = placed.find((p) => p.bullet.id === toId);
    return from && to ? bulletsBetween(placed, from, to) : [];
}

/** The two bullets, and between them, in order, those of `placed` that are on the straight line joining them. */
function bulletsBetween(placed: readonly PlacedBullet[], from: PlacedBullet, to: PlacedBullet): Bullet[] {
    const dx = to.position.x - from.position.x;
    const dy = to.position.y - from.position.y;
    const length = Math.hypot(dx, dy);
    const between = placed
        .filter(({ bullet }) => bullet !== from.bullet && bullet !== to.bullet)
        .map(({ bullet, position }) => {
            const x = position.x - from.position.x;
            const y = position.y - from.position.y;
            return { bullet, along: (x * dx + y * dy) / length, off: Math.abs(x * dy - y * dx) / length };
        })
        .filter(({ along, off }) => off < ON_LINE && along > 0 && along < length)
        .sort((a, b) => a.along - b.along);
    return [from.bullet, ...between.map((b) => b.bullet), to.bullet];
}

/**
 * The parts of a line between each two consecutive bullets of its path, less
 * those that `existing` lines already join. The first keeps the line's ID.
 */
function missingParts(line: Line, path: readonly string[], existing: readonly Line[]): Line[] {
    return path
        .slice(1)
        .map((to, i) => ({ ...line, from: path[i], to }))
        .filter(({ from, to }) => !existing.some((l) => joins(l, from, to)))
        .map((part, i) => (i === 0 ? part : { ...part, id: uuidv4() }));
}

/** Whether a line joins two bullets, in either direction. */
function joins(line: Line, a: string, b: string): boolean {
    return (line.from === a && line.to === b) || (line.from === b && line.to === a);
}

/** The document with a line's color replaced. Unchanged if there is no such line. */
export function recolorLine(doc: MapDocument, id: string, color: string): MapDocument {
    const i = doc.lines.findIndex((line) => line.id === id);
    return i === -1 ? doc : { ...doc, lines: doc.lines.with(i, { ...doc.lines[i], color }) };
}

/** Where a line is on the map, or null if one of its bullets is not in the document. */
export function lineEnds(doc: MapDocument, line: Line): LineEnds | null {
    const from = bulletPosition(doc, line.from);
    const to = bulletPosition(doc, line.to);
    return from && to && { from, to };
}

/** Where the bullet with this ID is on the map, or null if it is not in the document. */
export function bulletPosition(doc: MapDocument, id: string): Position | null {
    const bullet = getBullet(doc, { kind: "bullet", id });
    const station = bullet && getBulletStation(doc, bullet);
    return station ? slotPosition(station, bullet.point) : null;
}

/** The bullet drawn at a position on the map, if any: the position is within its 1/2 cell radius. */
export function bulletAt(doc: MapDocument, position: Position): Bullet | undefined {
    for (const station of doc.stations) {
        const i = bulletPositions(station).findIndex((p) => distance(p, position) <= 0.5);
        if (i !== -1) return station.bullets[i];
    }
    return undefined;
}

/**
 * Lines grouped so that lines meeting at a bullet, directly or through other
 * lines, are together. Groups are in the order of their first lines.
 */
export function joinedLines(lines: readonly Line[]): Line[][] {
    let groups: Line[][] = [];
    for (const line of lines) {
        const meets = (group: Line[]) =>
            group.some((l) => [l.from, l.to].some((end) => end === line.from || end === line.to));
        const [first, ...rest] = groups.filter(meets);
        if (!first) {
            groups.push([line]);
            continue;
        }
        // The line may join groups that were apart until now.
        const merged = [...first, ...rest.flat(), line];
        groups = groups.filter((g) => !rest.includes(g)).map((g) => (g === first ? merged : g));
    }
    return groups;
}
