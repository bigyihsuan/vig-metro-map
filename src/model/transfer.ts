import { v4 as uuidv4 } from "uuid";
import { BLOB_HALF_WIDTH, CELL_PX } from "../constants/units";
import { blobSpine } from "./blob";
import type { MapDocument } from "./document";
import { getBullet, getBulletStation } from "./elementRef";
import { bulletPosition } from "./line";
import { inRowOrColumn, ROUNDING, type LineEnds } from "./linePath";
import { distance, otherAxis, type Axis, type Point, type Position } from "./point";
import { bulletPositions, slotAxis, slotPosition, type Station } from "./station";

/** How a transfer between stations is drawn. */
type TransferKind = "thin" | "dotted" | "blob";

/**
 * The straight part of a transfer that its bullets are joined to, each by a leg
 * at a right angle to it. It is placed from the transfer's first bullet, so that it moves with it.
 */
type TransferTrunk = {
    /** Which way the trunk runs. */
    axis: Axis;
    /**
     * How many cells the trunk is from the first bullet: down if it is horizontal,
     * or right if it is vertical. Integer. At 0, the first bullet is on the trunk.
     */
    offset: number;
};

/**
 * A thin transfer: a black line between two or more bullets.
 *
 * Two bullets make a straight line, an L (a trunk through the first bullet) or a U or Z (a
 * trunk away from both). Each bullet after those is a branch: one more leg off the trunk.
 */
type ThinTransfer = TransferBase & { kind: "thin"; trunk: TransferTrunk };

/** A dotted transfer: a dotted arc of a circle between exactly two bullets. */
type DottedTransfer = TransferBase & {
    kind: "dotted";
    /**
     * The angle between the way the arc leaves the first bullet and the straight
     * line to the second, in whole degrees, up to `MAX_BEND` either way. Positive for an arc that turns
     * clockwise on the map from the first bullet to the second. At 0, it is straight.
     */
    bend: number;
};

/** A transfer between single bullets. */
type TransferBase = {
    /** Stable unique ID (UUID v4), for referring to the transfer across edits. */
    id: string;
    /** IDs of the bullets it joins: two or more, each of another station. */
    bullets: string[];
};

/** A blob transfer: a white shape with a black outline around every bullet of whole stations. */
type BlobTransfer = {
    /** Stable unique ID (UUID v4), for referring to the transfer across edits. */
    id: string;
    kind: "blob";
    /** IDs of the stations it joins: two or more, each in no other blob. */
    stations: string[];
};

/**
 * A transfer between different stations. It has the IDs of the bullets or
 * stations it joins, not positions, so it follows them when they move. Plain data.
 */
type Transfer = ThinTransfer | DottedTransfer | BlobTransfer;

/** An arc of a circle between two positions. `bend` is as in a `DottedTransfer`. */
type TransferArc = { from: Position; to: Position; bend: number };

/**
 * Where a transfer runs on the map: for a thin one, strokes, each through its points
 * in order, with its corners to be rounded, for a dotted one, its arc, and for a blob, its spine (see `blobSpine`).
 */
type TransferPath =
    { kind: "thin"; strokes: Position[][] } | ({ kind: "dotted" } & TransferArc) | { kind: "blob"; spine: LineEnds[] };

export type {
    BlobTransfer,
    DottedTransfer,
    ThinTransfer,
    Transfer,
    TransferArc,
    TransferKind,
    TransferPath,
    TransferTrunk,
};

/** The most a dotted transfer bends, in degrees, to either side: a half circle. */
export const MAX_BEND = 90;

/** The most a dotted transfer bends unless told otherwise, in degrees: as much as at Junius St on the MTA map. */
const FULL_BEND = 50;

/** A dotted transfer that would bend by less than this, in degrees, looks straight, so it has the full bend by default. */
const MIN_SLANT = 20;

export function createTransfer(from: string, to: string, trunk: TransferTrunk): ThinTransfer {
    return { id: uuidv4(), kind: "thin", bullets: [from, to], trunk };
}

export function createDottedTransfer(from: string, to: string, bend: number): DottedTransfer {
    return { id: uuidv4(), kind: "dotted", bullets: [from, to], bend };
}

/** A position's coordinate along a trunk that runs this way. */
const alongOf = (axis: Axis, p: Position) => (axis === "horizontal" ? p.x : p.y);
/** A position's coordinate across it, which is the same all along the trunk. */
const acrossOf = (axis: Axis, p: Position) => (axis === "horizontal" ? p.y : p.x);

/** The ID of the station that owns the bullet with this ID, or undefined if it is not in the document. */
function stationOf(doc: MapDocument, bullet: string): string | undefined {
    return getBullet(doc, { kind: "bullet", id: bullet })?.station;
}

/**
 * The document with a new transfer between bullets added. Unchanged if a bullet of it is
 * missing, two are of the same station, or another such transfer already joins all of them.
 */
export function addTransfer(doc: MapDocument, transfer: ThinTransfer | DottedTransfer): MapDocument {
    const stations = transfer.bullets.map((id) => stationOf(doc, id));
    if (stations.includes(undefined) || new Set(stations).size < stations.length) return doc;
    if (doc.transfers.some((t) => t.kind !== "blob" && transfer.bullets.every((id) => t.bullets.includes(id))))
        return doc;
    return { ...doc, transfers: [...doc.transfers, transfer] };
}

/**
 * The document with a bullet joined to a thin transfer as a branch. Unchanged if
 * either is missing, the transfer is of another kind, or it already joins a bullet of the same station.
 */
export function addBranch(doc: MapDocument, id: string, bullet: string): MapDocument {
    const station = stationOf(doc, bullet);
    const transfer = doc.transfers.find((t) => t.id === id);
    if (transfer?.kind !== "thin" || station === undefined) return doc;
    if (transfer.bullets.some((b) => stationOf(doc, b) === station)) return doc;
    return replaceTransfer(doc, { ...transfer, bullets: [...transfer.bullets, bullet] });
}

/**
 * The document with two stations in one blob transfer. If either is in a blob
 * already, the other joins it, and if both are, the second's blob becomes part of
 * the first's. Unchanged if they are in the same one already, are the same station, or one is missing.
 */
export function joinInBlob(doc: MapDocument, a: string, b: string): MapDocument {
    if (a === b || [a, b].some((id) => !doc.stations.some((s) => s.id === id))) return doc;
    const blobOf = (station: string) =>
        doc.transfers.find((t): t is BlobTransfer => t.kind === "blob" && t.stations.includes(station));
    const [first, second] = [blobOf(a), blobOf(b)];
    if (first && first === second) return doc;
    const stations = [...(first?.stations ?? [a]), ...(second?.stations ?? [b])];
    const kept = first ?? second;
    if (!kept) return { ...doc, transfers: [...doc.transfers, { id: uuidv4(), kind: "blob", stations }] };
    const joined = replaceTransfer(doc, { ...kept, stations });
    return first && second ? deleteTransfer(joined, second.id) : joined;
}

/** The document with a thin transfer's trunk replaced. Unchanged if there is no such transfer. */
export function setTransferTrunk(doc: MapDocument, id: string, trunk: TransferTrunk): MapDocument {
    const transfer = doc.transfers.find((t) => t.id === id);
    return transfer?.kind === "thin" ? replaceTransfer(doc, { ...transfer, trunk }) : doc;
}

/** The document with a dotted transfer's bend replaced. Unchanged if there is no such transfer. */
export function setTransferBend(doc: MapDocument, id: string, bend: number): MapDocument {
    const transfer = doc.transfers.find((t) => t.id === id);
    return transfer?.kind === "dotted" ? replaceTransfer(doc, { ...transfer, bend }) : doc;
}

/** The document without the transfer with this ID. Unchanged if there is no such transfer. */
export function deleteTransfer(doc: MapDocument, id: string): MapDocument {
    const transfers = doc.transfers.filter((t) => t.id !== id);
    return transfers.length === doc.transfers.length ? doc : { ...doc, transfers };
}

function replaceTransfer(doc: MapDocument, transfer: Transfer): MapDocument {
    return { ...doc, transfers: doc.transfers.map((t) => (t.id === transfer.id ? transfer : t)) };
}

/** The IDs of the stations that a transfer joins, in its order. */
export function transferStations(doc: MapDocument, transfer: Transfer): string[] {
    return transfer.kind === "blob" ? transfer.stations : transfer.bullets.flatMap((id) => stationOf(doc, id) ?? []);
}

/** The transfers that join the station with this ID to others. */
export function stationTransfers(doc: MapDocument, station: string): Transfer[] {
    return doc.transfers.filter((t) => transferStations(doc, t).includes(station));
}

/**
 * A document's transfers once the bullets with these IDs are deleted, given the
 * document that still has them. A transfer left with one bullet goes too. One that
 * loses its first bullet keeps its trunk where it is, or on the nearest whole number of cells from its next bullet.
 * A blob loses the stations that have no bullets left, and goes if it is left with one station.
 */
export function transfersWithout(doc: MapDocument, deleted: ReadonlySet<string>): Transfer[] {
    return doc.transfers.flatMap((transfer): Transfer[] => {
        if (transfer.kind === "blob") {
            const stations = transfer.stations.filter((id) =>
                doc.stations.find((s) => s.id === id)?.bullets.some((b) => !deleted.has(b.id)),
            );
            if (stations.length === transfer.stations.length) return [transfer];
            return stations.length < 2 ? [] : [{ ...transfer, stations }];
        }
        const bullets = transfer.bullets.filter((id) => !deleted.has(id));
        if (bullets.length === transfer.bullets.length) return [transfer];
        if (bullets.length < 2 || transfer.kind === "dotted") return [];
        const { axis, offset } = transfer.trunk;
        const before = bulletPosition(doc, transfer.bullets[0]);
        const after = bulletPosition(doc, bullets[0]);
        if (!before || !after) return [{ ...transfer, bullets }];
        const moved = Math.round(acrossOf(axis, before) + offset - acrossOf(axis, after)) + 0;
        return [{ ...transfer, bullets, trunk: { axis, offset: moved } }];
    });
}

/** A trunk turned clockwise on screen, along with its bullets, by a number of right angles, 0 or more. */
export function turnTrunk({ axis, offset }: TransferTrunk, quarters: number): TransferTrunk {
    for (let i = quarters % 4; i > 0; i--) {
        // What was below is now to the left, and what was to the right is now below. Adding 0 turns -0 into 0.
        if (axis === "horizontal") offset = -offset + 0;
        axis = otherAxis(axis);
    }
    return { axis, offset };
}

/** The other L between the same two bullets: the trunk runs through the first bullet the other way. */
export function flipTrunk({ axis }: TransferTrunk): TransferTrunk {
    return { axis: otherAxis(axis), offset: 0 };
}

/**
 * The trunk a transfer from a bullet to a position had best have, before the
 * user says otherwise: straight if it can be, or else an L. An L leaves the
 * end of a row of bullets along the row, and anywhere else on a row across it. If the
 * first bullet is in no row, the same goes for the bullet it arrives at.
 * `toId` is the bullet at the position, if there is one.
 */
export function defaultTrunk(doc: MapDocument, fromId: string, to: Position, toId?: string): TransferTrunk {
    const from = bulletPosition(doc, fromId);
    if (!from) return { axis: "vertical", offset: 0 };
    if (inRowOrColumn(from, to)) {
        return { axis: Math.abs(from.y - to.y) < ROUNDING ? "horizontal" : "vertical", offset: 0 };
    }
    const leaves = clearAxis(doc, fromId, to);
    if (leaves) return { axis: leaves, offset: 0 };
    const arrives = toId === undefined ? null : clearAxis(doc, toId, from);
    return { axis: arrives ? otherAxis(arrives) : "vertical", offset: 0 };
}

/**
 * Which way to leave a bullet for a position without running over the bullets
 * of its station: along their row, or across it if some are in the way. Null if there is no row.
 */
function clearAxis(doc: MapDocument, id: string, toward: Position): Axis | null {
    const bullet = getBullet(doc, { kind: "bullet", id });
    const station = bullet && getBulletStation(doc, bullet);
    const axis = station && slotAxis(station, bullet.point);
    if (!axis) return null;
    const from = alongOf(axis, slotPosition(station, bullet.point));
    const way = Math.sign(alongOf(axis, toward) - from);
    const blocked = bulletPositions(station).some((p) => (alongOf(axis, p) - from) * way > ROUNDING);
    return way === 0 || blocked ? otherAxis(axis) : axis;
}

/**
 * The trunk that runs through a cell, for a transfer that starts at `from`: the
 * first leg goes whichever way the cell is farther, and the trunk is at a right
 * angle to it. `flipped` takes the other way.
 */
export function trunkThrough(from: Position, cell: Point, flipped: boolean): TransferTrunk {
    const dx = cell.x - from.x;
    const dy = cell.y - from.y;
    const axis: Axis = Math.abs(dy) >= Math.abs(dx) !== flipped ? "horizontal" : "vertical";
    // Adding 0 turns -0 into 0.
    return { axis, offset: Math.round(axis === "horizontal" ? dy : dx) + 0 };
}

/** Which way one position is from another, in radians, clockwise on the map from the right. */
const heading = (from: Position, to: Position) => Math.atan2(to.y - from.y, to.x - from.x);

/** A degree in radians. */
const RADIANS = Math.PI / 180;

/**
 * The bend a dotted transfer from a bullet to a position had best have, before
 * the user says otherwise. `toId` is the bullet at the position, if there is one.
 *
 * It leaves the bullet the way a thin transfer would (see `defaultTrunk`), or as near to that as
 * `FULL_BEND` allows, as at 59 St on the MTA map. Where that would make it straight or nearly so, it has the full bend
 * instead: below bullets that are side by side, as at Junius St, and to the right of ones above each other.
 */
export function defaultBend(doc: MapDocument, fromId: string, to: Position, toId?: string): number {
    const from = bulletPosition(doc, fromId);
    if (!from) return FULL_BEND;
    const { axis } = defaultTrunk(doc, fromId, to, toId);
    const horizontal = axis === "horizontal";
    const way = heading(from, to);
    const [along, across] = horizontal ? [Math.cos(way), Math.sin(way)] : [Math.sin(way), Math.cos(way)];
    /** The angle between the straight line and the axis, from 0 to 90 degrees. */
    const slant = Math.atan2(Math.abs(across), Math.abs(along)) / RADIANS;
    if (slant < MIN_SLANT) {
        // The middle of an arc with a positive bend is to the left of the way there.
        const positive = horizontal ? along < 0 : along > 0;
        return positive ? FULL_BEND : -FULL_BEND;
    }
    // Leaving nearer to the axis is a turn one way or the other, depending on which quarter the line goes into.
    const positive = along * across > 0 === horizontal;
    const bend = Math.round(Math.min(slant, FULL_BEND));
    return positive ? bend : -bend;
}

/** The bend of the arc between two positions that runs through a cell, to the nearest degree, or `MAX_BEND` if that is less. */
export function bendThrough(from: Position, to: Position, cell: Point): number {
    if (distance(from, cell) < ROUNDING || distance(cell, to) < ROUNDING) return 0;
    // Going there by way of any point of an arc turns by as much as the arc's bend.
    const turn = (heading(cell, to) - heading(from, cell)) / RADIANS;
    const nearest = turn - 360 * Math.round(turn / 360);
    // Adding 0 turns -0 into 0.
    return Math.round(Math.min(Math.max(nearest, -MAX_BEND), MAX_BEND)) + 0;
}

/** The position a part of the way along an arc, from 0 at its start to 1 at its end. */
export function arcPoint({ from, to, bend }: TransferArc, part: number): Position {
    const angle = bend * RADIANS;
    // Straight from the start to there, by the angle it turns by on the way.
    const reach = distance(from, to) * (bend === 0 ? part : Math.sin(angle * part) / Math.sin(angle));
    const way = heading(from, to) - angle * (1 - part);
    return { x: from.x + reach * Math.cos(way), y: from.y + reach * Math.sin(way) };
}

/** How long an arc is, in cells. */
export function arcLength({ from, to, bend }: TransferArc): number {
    const angle = bend * RADIANS;
    return distance(from, to) * (bend === 0 ? 1 : angle / Math.sin(angle));
}

/** Where a transfer runs, or null if one of its bullets or stations is not in the document. */
export function transferPath(doc: MapDocument, transfer: Transfer): TransferPath | null {
    if (transfer.kind === "blob") {
        const stations = blobStations(doc, transfer);
        return stations && { kind: "blob", spine: blobSpine(stations) };
    }
    const positions = transferPositions(doc, transfer);
    if (!positions) return null;
    if (transfer.kind === "thin") return { kind: "thin", strokes: traceTransfer(positions, transfer.trunk) };
    const [from, to] = positions;
    return { kind: "dotted", from, to, bend: transfer.bend };
}

/** How many straight parts stand in for an arc where only its rough course matters. */
const ARC_PARTS = 32;

/** The course of a path as straight parts: strokes, each through its points in order. Corners are sharp. */
export function pathStrokes(path: TransferPath): Position[][] {
    if (path.kind === "thin") return path.strokes;
    if (path.kind === "blob") return path.spine.map(({ from, to }) => [from, to]);
    return [Array.from({ length: ARC_PARTS + 1 }, (_, i) => arcPoint(path, i / ARC_PARTS))];
}

/** How far from the middle of a thin or dotted transfer the pointer may be to pick it, in cells, as it is too thin to hit with ease. */
export const TRANSFER_REACH = 1 / 6;

/** How far a blob goes to each side of its spine, in cells, with its outline. */
const BLOB_REACH = BLOB_HALF_WIDTH / CELL_PX;

/** A document's transfers in the order they are drawn in: blobs over the others, as those end at a blob's edge. */
export function transferDrawOrder(doc: MapDocument): Transfer[] {
    const isBlob = (t: Transfer) => t.kind === "blob";
    return [...doc.transfers.filter((t) => !isBlob(t)), ...doc.transfers.filter(isBlob)];
}

/** The transfer drawn at a position on the map, if any; the topmost if there are several. */
export function transferAt(doc: MapDocument, position: Position): Transfer | undefined {
    return transferDrawOrder(doc).findLast((transfer) => {
        const path = transferPath(doc, transfer);
        const reach = transfer.kind === "blob" ? BLOB_REACH : TRANSFER_REACH;
        return (
            path &&
            pathStrokes(path).some((stroke) =>
                stroke.slice(1).some((to, i) => distanceToSegment(position, stroke[i], to) <= reach),
            )
        );
    });
}

/** How far a position is from the nearest point of the straight line between two others. */
function distanceToSegment(p: Position, from: Position, to: Position): number {
    const [dx, dy] = [to.x - from.x, to.y - from.y];
    const lengthSquared = dx * dx + dy * dy;
    const t = lengthSquared === 0 ? 0 : ((p.x - from.x) * dx + (p.y - from.y) * dy) / lengthSquared;
    const along = Math.min(Math.max(t, 0), 1);
    return distance(p, { x: from.x + along * dx, y: from.y + along * dy });
}

/** The stations of a blob, in its order, or null if one is not in the document. */
function blobStations(doc: MapDocument, { stations: ids }: BlobTransfer): Station[] | null {
    const stations = ids.flatMap((id) => doc.stations.find((s) => s.id === id) ?? []);
    return stations.length === ids.length ? stations : null;
}

/** Where the bullets of a transfer between bullets are, in their order, or null if one is not in the document. */
export function transferPositions(doc: MapDocument, transfer: ThinTransfer | DottedTransfer): Position[] | null {
    const positions = transfer.bullets.flatMap((id) => bulletPosition(doc, id) ?? []);
    return positions.length === transfer.bullets.length ? positions : null;
}

/**
 * The strokes of a thin transfer between bullets at these positions, the first being the one its trunk is placed from.
 *
 * The trunk goes as far as the outermost legs, and turns into them: they are
 * one stroke, whose corners are rounded. The legs between them meet
 * the trunk at a T, so each is a stroke of its own. So are legs at an end of the
 * trunk that go both ways from it, or beside a bullet that is on it.
 */
export function traceTransfer(positions: readonly Position[], { axis, offset }: TransferTrunk): Position[][] {
    if (positions.length === 0) return [];
    const at = (along: number, across: number): Position =>
        axis === "horizontal" ? { x: along, y: across } : { x: across, y: along };
    const level = acrossOf(axis, positions[0]) + offset;

    /** The places along the trunk with bullets, in order, and how far each goes to both sides of it. */
    const stops: { along: number; low: number; high: number; onTrunk: boolean }[] = [];
    for (const p of [...positions].sort((a, b) => alongOf(axis, a) - alongOf(axis, b))) {
        const across = acrossOf(axis, p);
        const last = stops.at(-1);
        const onTrunk = Math.abs(across - level) < ROUNDING;
        if (last && alongOf(axis, p) - last.along < ROUNDING) {
            last.low = Math.min(last.low, across);
            last.high = Math.max(last.high, across);
            last.onTrunk ||= onTrunk;
        } else {
            const [low, high] = [Math.min(level, across), Math.max(level, across)];
            stops.push({ along: alongOf(axis, p), low, high, onTrunk });
        }
    }

    const leg = ({ along, low, high }: (typeof stops)[number]) => [at(along, low), at(along, high)];
    const [first, last] = [stops[0], stops[stops.length - 1]];
    if (first === last) return [leg(first)];

    /** Where the trunk's stroke goes on to past its end, if it turns there. */
    const turnsTo = ({ along, low, high, onTrunk }: (typeof stops)[number]): Position[] => {
        const bothWays = low < level && high > level;
        return onTrunk || bothWays ? [] : [at(along, high > level ? high : low)];
    };
    const [start, end] = [turnsTo(first), turnsTo(last)];
    const trunk = [...start, at(first.along, level), at(last.along, level), ...end];
    const apart = stops.filter((stop) => {
        if ((stop === first && start.length > 0) || (stop === last && end.length > 0)) return false;
        return stop.high - stop.low > ROUNDING;
    });
    return [trunk, ...apart.map(leg)];
}
