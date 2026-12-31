import { v4 as uuidv4 } from "uuid";
import type { Bullet } from "./bullet";
import type { MapDocument } from "./document";
import { getBullet, getBulletStation } from "./elementRef";
import {
    headingAcross,
    HEADINGS,
    isSnapped,
    otherLeg,
    reverseShape,
    ROUNDING,
    runsStraight,
    sameShape,
    sharpTurns,
    snapEnd,
    STRAIGHT,
    straightLegs,
    traceLine,
    traceLines,
    type Diagonal,
    type Heading,
    type Leg,
    type LineEnds,
    type LinePath,
    type LineShape,
    type SharpTurn,
} from "./linePath";
import { distance, otherAxis, type Axis, type Position } from "./point";
import { bulletPositions, isDiagonalStation, slotAxis, slotDiagonal, slotPosition } from "./station";

/**
 * A line between two bullets, straight or with a turn. Its ends are the bullets' IDs, not
 * positions, so it follows them when they move. Plain data.
 */
type Line = {
    /** Stable unique ID (UUID v4), for referring to the line across edits. */
    id: string;
    /** ID of the service the line belongs to, or null if it belongs to none. */
    service: string | null;
    /** Hex color. */
    color: string;
    /** ID of the bullet the line starts at. */
    from: string;
    /** ID of the bullet the line ends at. */
    to: string;
    /** How the line gets from one to the other. */
    shape: LineShape;
    /** Which lines it is over and under: an integer, higher ones on top. Lines on the same layer go by their order. */
    layer: number;
    /** The style of this line. */
    lineStyle: LineStyle;
};

/** Lines may be solid or striped. */
type LineStyle = "solid" | "striped";

export type { Line, LineStyle };

/** The style of lines and services that do not say otherwise. */
export const DEFAULT_LINE_STYLE: LineStyle = "solid";

/** The layer lines are on unless they are moved to another. Layers may go below it. */
export const DEFAULT_LAYER = 0;

/** A line between two bullets, to begin with in the color of the one it starts at, on the default layer and of no service. */
export function createLine(
    from: Bullet,
    to: Bullet,
    shape: LineShape = STRAIGHT,
    lineStyle: LineStyle = DEFAULT_LINE_STYLE,
): Line {
    return {
        id: uuidv4(),
        service: null,
        color: from.color,
        from: from.id,
        to: to.id,
        shape,
        layer: DEFAULT_LAYER,
        lineStyle,
    };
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
    const path = lineStops(placed, line);
    if (!path) return doc;
    // Divide the lines already there first, so any that this one would overlap show up as its parts.
    const stations = new Set(path.map((p) => p.bullet.station));
    const divided = splitLines(doc, stations);
    const parts = missingParts(line, path, divided.lines);
    return parts.length > 0 ? { ...divided, lines: [...divided.lines, ...parts] } : doc;
}

/**
 * The document with lines divided at the bullets on them: a line that passes
 * exactly through the center of a bullet with its symbol becomes a line to that
 * bullet and one from it. A turn is divided only at bullets on its straight
 * legs, not on its arc, as the parts of an arc are not turns. A part between
 * two bullets that another line already joins is left out.
 *
 * Only looks at what the stations with these IDs could have changed by being
 * placed: lines that end at their bullets, and lines their bullets are on.
 */
export function splitLines(doc: MapDocument, stations: ReadonlySet<string>): MapDocument {
    const placed = placedBullets(doc);
    const touched = new Set(placed.filter((p) => stations.has(p.bullet.station)).map((p) => p.bullet.id));
    let lines = doc.lines;
    for (const line of doc.lines) {
        const path = lineStops(placed, line);
        if (!path || path.length === 2 || !path.some((p) => touched.has(p.bullet.id))) continue;
        const i = lines.indexOf(line);
        const others = lines.toSpliced(i, 1);
        lines = others.toSpliced(i, 0, ...missingParts(line, path, others));
    }
    return lines === doc.lines ? doc : { ...doc, lines };
}

/**
 * The document with the lines already joining each two consecutive bullets on
 * a line's way given the line's service, color and style, and the shape of its part between them.
 * The line itself need not be in the document. Unchanged if they have them already.
 */
export function restyleAlong(doc: MapDocument, line: Line): MapDocument {
    const parts = lineParts(line, lineStops(placedBullets(doc), line) ?? []);
    let changed = false;
    const lines = doc.lines.map((l) => {
        const part = parts.find((p) => joins(l, p.from, p.to));
        if (!part) return l;
        const shape = part.from === l.from ? part.shape : reverseShape(part.shape);
        const { service, color, lineStyle } = line;
        const same = l.service === service && l.color === color && l.lineStyle === lineStyle;
        if (same && sameShape(l.shape, shape)) return l;
        changed = true;
        return { ...l, service, color, lineStyle, shape };
    });
    return changed ? { ...doc, lines } : doc;
}

/**
 * Which way a turn from one bullet to another had best start: across the row
 * of bullets it leaves, or if there is no such row, so that it ends
 * across the one it arrives at. Horizontal if neither decides it. The second
 * bullet may be left out while it is not known.
 */
export function turnStart(doc: MapDocument, fromId: string, toId?: string): Axis {
    const leaves = bulletAxis(doc, fromId);
    if (leaves) return otherAxis(leaves);
    // A turn that ends across a row starts along it.
    return (toId === undefined ? null : bulletAxis(doc, toId)) ?? "horizontal";
}

/**
 * Which diagonal a 90-degree turn with diagonal legs had best start along: as
 * for `turnStart`, but going by the rows of diagonal stations. The falling one if
 * neither decides it, as at a horizontal or vertical row, which both diagonals leave alike.
 */
export function diagonalTurnStart(doc: MapDocument, fromId: string, toId?: string): Heading {
    const leaves = bulletDiagonal(doc, fromId);
    if (leaves) return headingAcross(leaves);
    return (toId === undefined ? null : bulletDiagonal(doc, toId)) ?? "falling";
}

/**
 * Which leg of a 45-degree turn from a bullet to a position had best come
 * first: the one that leaves across the row of bullets it starts at, or if there
 * is no such row, so that it ends across the one it arrives at. The straight leg
 * if neither decides it. `toId` is the bullet at the position, if there is one.
 */
export function turn45Start(doc: MapDocument, fromId: string, to: Position, toId?: string): Leg {
    const from = bulletPosition(doc, fromId);
    if (!from) return "straight";
    const straight: Axis = Math.abs(to.x - from.x) > Math.abs(to.y - from.y) ? "horizontal" : "vertical";
    const leaves = legAcross(doc, fromId, straight);
    if (leaves) return leaves;
    const arrives = toId === undefined ? null : legAcross(doc, toId, straight);
    return arrives ? otherLeg(arrives) : "straight";
}

/**
 * The 135-degree turns from a bullet to a position, best first: by how squarely
 * they leave the row of bullets they start at, then by how squarely they arrive at the
 * one they end at, and then the shortest way first. `toId` is the bullet at the position, if there is one.
 */
export function turn135Options(doc: MapDocument, fromId: string, to: Position, toId?: string): SharpTurn[] {
    const from = bulletPosition(doc, fromId);
    if (!from) return [];
    const leaves = bulletHeading(doc, fromId);
    const arrives = toId === undefined ? null : bulletHeading(doc, toId);
    return sharpTurns(from, to).sort(
        (a, b) =>
            offSquare(leaves, a.first) - offSquare(leaves, b.first) ||
            offSquare(arrives, a.last) - offSquare(arrives, b.last),
    );
}

/** How many eighth-turns a leg is from a right angle to a row of bullets: 0 to 2. 0 if there is no row. */
function offSquare(row: Heading | null, leg: Heading): number {
    if (!row) return 0;
    return Math.abs(2 - Math.abs(HEADINGS.indexOf(row) - HEADINGS.indexOf(leg)));
}

/** Which way the station of the bullet with this ID runs at the bullet, diagonal or not. Null if there is no one way. */
function bulletHeading(doc: MapDocument, id: string): Heading | null {
    return bulletAxis(doc, id) ?? bulletDiagonal(doc, id);
}

/**
 * The leg of a 45-degree turn that is best at a bullet, given which way its
 * straight leg runs: the one at a right angle to the bullet's row, or the
 * diagonal one if the straight one would run along the row. Null if there is no row.
 */
function legAcross(doc: MapDocument, id: string, straight: Axis): Leg | null {
    const bullet = getBullet(doc, { kind: "bullet", id });
    const station = bullet && getBulletStation(doc, bullet);
    if (!station) return null;
    if (isDiagonalStation(station)) return "diagonal";
    const axis = slotAxis(station, bullet.point);
    if (!axis) return null;
    return axis === straight ? "diagonal" : "straight";
}

/** Which way the station of the bullet with this ID runs at the bullet (see `slotAxis`). */
function bulletAxis(doc: MapDocument, id: string): Axis | null {
    const bullet = getBullet(doc, { kind: "bullet", id });
    const station = bullet && getBulletStation(doc, bullet);
    return station ? slotAxis(station, bullet.point) : null;
}

/** Which diagonal the station of the bullet with this ID runs along at the bullet (see `slotDiagonal`). */
function bulletDiagonal(doc: MapDocument, id: string): Diagonal | null {
    const bullet = getBullet(doc, { kind: "bullet", id });
    const station = bullet && getBulletStation(doc, bullet);
    return station ? slotDiagonal(station, bullet.point) : null;
}

type PlacedBullet = { bullet: Bullet; position: Position };

function placedBullets(doc: MapDocument): PlacedBullet[] {
    return doc.stations.flatMap((station) => {
        const positions = bulletPositions(station);
        return station.bullets.map((bullet, i) => ({ bullet, position: positions[i] }));
    });
}

/**
 * The bullets a line stops at, in order: its ends, and those of the same symbol
 * on its straight parts. Null if an end is missing or the ends' symbols differ.
 */
function lineStops(placed: readonly PlacedBullet[], line: Line): PlacedBullet[] | null {
    const from = placed.find((p) => p.bullet.id === line.from);
    const to = placed.find((p) => p.bullet.id === line.to);
    if (!from || !to || from.bullet.symbol !== to.bullet.symbol) return null;
    const sameSymbol = placed.filter(({ bullet }) => bullet.symbol === from.bullet.symbol);
    return bulletsBetween(sameSymbol, from, to, line.shape);
}

/**
 * The bullets that the straight parts of a line of this shape between two
 * bullets pass exactly through the center of, whatever their symbols, in
 * order and with its ends. Empty if an end is missing.
 */
export function bulletsOnWay(doc: MapDocument, fromId: string, toId: string, shape: LineShape): Bullet[] {
    const placed = placedBullets(doc);
    const from = placed.find((p) => p.bullet.id === fromId);
    const to = placed.find((p) => p.bullet.id === toId);
    return from && to ? bulletsBetween(placed, from, to, shape).map((p) => p.bullet) : [];
}

/**
 * The two bullets, and between them, in order, those of `placed` that are on
 * the straight parts of a line of this shape joining them. A turn is taken to
 * be as tight as it can be, whatever lines are beside it, so that they do not change where it is divided.
 */
function bulletsBetween(
    placed: readonly PlacedBullet[],
    from: PlacedBullet,
    to: PlacedBullet,
    shape: LineShape,
): PlacedBullet[] {
    const others = placed.filter(({ bullet }) => bullet !== from.bullet && bullet !== to.bullet);
    const legs = straightLegs(traceLine({ from: from.position, to: to.position }, shape));
    return [from, ...legs.flatMap((leg) => bulletsOnLeg(others, leg)), to];
}

/** Those of `placed` on a straight leg, ends included, in order along it. */
function bulletsOnLeg(placed: readonly PlacedBullet[], { from, to }: LineEnds): PlacedBullet[] {
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const length = Math.hypot(dx, dy);
    return placed
        .map((p) => {
            const x = p.position.x - from.x;
            const y = p.position.y - from.y;
            return { p, along: (x * dx + y * dy) / length, off: Math.abs(x * dy - y * dx) / length };
        })
        .filter(({ along, off }) => off < ROUNDING && along > -ROUNDING && along < length + ROUNDING)
        .sort((a, b) => a.along - b.along)
        .map(({ p }) => p);
}

/**
 * The parts of a line between each two consecutive bullets of its path, all with
 * the line's ID. Of a turn's parts, the one with the arc is a turn and the others are straight.
 */
function lineParts(line: Line, path: readonly PlacedBullet[]): Line[] {
    return path.slice(1).map((to, i) => ({
        ...line,
        from: path[i].bullet.id,
        to: to.bullet.id,
        shape: runsStraight(path[i].position, to.position, line.shape) ? STRAIGHT : line.shape,
    }));
}

/** The parts of a line, less those that `existing` lines already join. The first keeps the line's ID. */
function missingParts(line: Line, path: readonly PlacedBullet[], existing: readonly Line[]): Line[] {
    return lineParts(line, path)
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

/** The document with a line's style replaced. Unchanged if there is no such line. */
export function setLineStyle(doc: MapDocument, id: string, lineStyle: LineStyle): MapDocument {
    const i = doc.lines.findIndex((line) => line.id === id);
    return i === -1 ? doc : { ...doc, lines: doc.lines.with(i, { ...doc.lines[i], lineStyle }) };
}

/** Ways to change a line's layer: past every other line, or by one layer. */
export type LayerMove = "top" | "up" | "down" | "bottom";

/**
 * The document with a line moved to another layer. Unchanged if there is no such
 * line, or if it is already above every other line and moved up, or below them and moved down.
 */
export function moveLineLayer(doc: MapDocument, id: string, move: LayerMove): MapDocument {
    const i = doc.lines.findIndex((line) => line.id === id);
    if (i === -1) return doc;
    const line = doc.lines[i];
    const others = doc.lines.filter((l) => l !== line).map((l) => l.layer);
    const rises = move === "top" || move === "up";
    if (others.every((other) => (rises ? other < line.layer : other > line.layer))) return doc;
    const layer = {
        top: Math.max(...others) + 1,
        up: line.layer + 1,
        down: line.layer - 1,
        bottom: Math.min(...others) - 1,
    }[move];
    return { ...doc, lines: doc.lines.with(i, { ...line, layer }) };
}

/** Where a line's ends are on the map, or null if one of its bullets is not in the document. */
export function lineEnds(doc: MapDocument, line: Line): LineEnds | null {
    const from = bulletPosition(doc, line.from);
    const to = bulletPosition(doc, line.to);
    return from && to && { from, to };
}

/**
 * Where the document's lines run on the map, by their IDs, less any with a
 * bullet that is not in the document. They are traced together, as a turn's
 * radius depends on the turns beside it (see `traceLines`).
 */
export function linePaths(doc: MapDocument): Map<string, LinePath> {
    const placed = doc.lines.flatMap(({ id, shape }, i) => {
        const ends = lineEnds(doc, doc.lines[i]);
        return ends ? [{ id, ends, shape }] : [];
    });
    const paths = traceLines(placed);
    return new Map(placed.map(({ id }, i) => [id, paths[i]]));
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
 * Where a straight line from a position ends when the pointer is at `pointer`,
 * keeping it at a multiple of 45 degrees, and the bullet it ends at, if any.
 * A bullet under the pointer that such a line reaches is taken first, as close to the
 * start the pointer may be nearer to another angle; otherwise it is the one under the snapped end.
 * A bullet whose center is off the line is never taken.
 */
export function snapToBullet(
    doc: MapDocument,
    from: Position,
    pointer: Position,
): { position: Position; bullet: Bullet | undefined } {
    const end = snapEnd(from, pointer);
    for (const at of [pointer, end]) {
        const bullet = bulletAt(doc, at);
        const position = bullet && bulletPosition(doc, bullet.id);
        if (position && isSnapped(from, position)) return { position, bullet };
    }
    return { position: end, bullet: undefined };
}

/**
 * Lines in the groups they are drawn in, bottom to top: by layer, and within a
 * layer, as grouped by `joinedLines`.
 */
export function lineDrawGroups(lines: readonly Line[]): Line[][] {
    const layers = [...new Set(lines.map((line) => line.layer))].sort((a, b) => a - b);
    return layers.flatMap((layer) => joinedLines(lines.filter((line) => line.layer === layer)));
}

/** Those of `lines` on layers below a line's that meet it at a bullet, bottom to top. */
export function lowerJoinedLines(lines: readonly Line[], line: Line): Line[] {
    const ends = [line.from, line.to];
    return lines
        .filter((l) => l.layer < line.layer && (ends.includes(l.from) || ends.includes(l.to)))
        .sort((a, b) => a.layer - b.layer);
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
