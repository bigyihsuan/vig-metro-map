import { v4 as uuidv4 } from "uuid";
import type { MapDocument } from "./document";
import { getBullet, getBulletStation } from "./elementRef";
import { bulletPosition } from "./line";
import { inRowOrColumn, ROUNDING } from "./linePath";
import { distance, otherAxis, type Axis, type Point, type Position } from "./point";
import { bulletPositions, slotAxis, slotPosition } from "./station";

/** How a transfer between stations is drawn. Dotted and blob transfers are planned. */
type TransferKind = "thin";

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
 * A transfer between bullets of different stations. Its ends are the bullets'
 * IDs, not positions, so it follows them when they move. Plain data.
 *
 * Two bullets make a straight line, an L (a trunk through the first bullet) or a U or Z (a
 * trunk away from both). Each bullet after those is a branch: one more leg off the trunk.
 */
type Transfer = {
    /** Stable unique ID (UUID v4), for referring to the transfer across edits. */
    id: string;
    kind: TransferKind;
    /** IDs of the bullets it joins: two or more, each of another station. */
    bullets: string[];
    trunk: TransferTrunk;
};

/** Where a transfer runs on the map: strokes, each through its points in order, with its corners to be rounded. */
type TransferPath = Position[][];

export type { Transfer, TransferKind, TransferPath, TransferTrunk };

export function createTransfer(from: string, to: string, trunk: TransferTrunk): Transfer {
    return { id: uuidv4(), kind: "thin", bullets: [from, to], trunk };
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
 * The document with a new transfer added. Unchanged if a bullet of it is
 * missing, two are of the same station, or another transfer already joins all of them.
 */
export function addTransfer(doc: MapDocument, transfer: Transfer): MapDocument {
    const stations = transfer.bullets.map((id) => stationOf(doc, id));
    if (stations.includes(undefined) || new Set(stations).size < stations.length) return doc;
    if (doc.transfers.some((t) => transfer.bullets.every((id) => t.bullets.includes(id)))) return doc;
    return { ...doc, transfers: [...doc.transfers, transfer] };
}

/**
 * The document with a bullet joined to a transfer as a branch. Unchanged if
 * either is missing, or the transfer already joins a bullet of the same station.
 */
export function addBranch(doc: MapDocument, id: string, bullet: string): MapDocument {
    const station = stationOf(doc, bullet);
    const transfer = doc.transfers.find((t) => t.id === id);
    if (!transfer || station === undefined) return doc;
    if (transfer.bullets.some((b) => stationOf(doc, b) === station)) return doc;
    return replaceTransfer(doc, { ...transfer, bullets: [...transfer.bullets, bullet] });
}

/** The document with a transfer's trunk replaced. Unchanged if there is no such transfer. */
export function setTransferTrunk(doc: MapDocument, id: string, trunk: TransferTrunk): MapDocument {
    const transfer = doc.transfers.find((t) => t.id === id);
    return transfer ? replaceTransfer(doc, { ...transfer, trunk }) : doc;
}

/** The document without the transfer with this ID. Unchanged if there is no such transfer. */
export function deleteTransfer(doc: MapDocument, id: string): MapDocument {
    const transfers = doc.transfers.filter((t) => t.id !== id);
    return transfers.length === doc.transfers.length ? doc : { ...doc, transfers };
}

function replaceTransfer(doc: MapDocument, transfer: Transfer): MapDocument {
    return { ...doc, transfers: doc.transfers.map((t) => (t.id === transfer.id ? transfer : t)) };
}

/** The transfers that join a bullet of the station with this ID. */
export function stationTransfers(doc: MapDocument, station: string): Transfer[] {
    return doc.transfers.filter((t) => t.bullets.some((id) => stationOf(doc, id) === station));
}

/**
 * A document's transfers once the bullets with these IDs are deleted, given the
 * document that still has them. A transfer left with one bullet goes too. One that
 * loses its first bullet keeps its trunk where it is, or on the nearest whole number of cells from its next bullet.
 */
export function transfersWithout(doc: MapDocument, deleted: ReadonlySet<string>): Transfer[] {
    return doc.transfers.flatMap((transfer) => {
        const bullets = transfer.bullets.filter((id) => !deleted.has(id));
        if (bullets.length === transfer.bullets.length) return [transfer];
        if (bullets.length < 2) return [];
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

/** Where a transfer runs, or null if one of its bullets is not in the document. */
export function transferPath(doc: MapDocument, transfer: Transfer): TransferPath | null {
    const positions = transferPositions(doc, transfer);
    return positions && traceTransfer(positions, transfer.trunk);
}

/** How far from the middle of a transfer the pointer may be to pick it, in cells, as it is too thin to hit with ease. */
export const TRANSFER_REACH = 1 / 6;

/** The transfer drawn at a position on the map, if any; the topmost if there are several. */
export function transferAt(doc: MapDocument, position: Position): Transfer | undefined {
    return doc.transfers.findLast((transfer) =>
        transferPath(doc, transfer)?.some((stroke) =>
            stroke.slice(1).some((to, i) => distanceToSegment(position, stroke[i], to) <= TRANSFER_REACH),
        ),
    );
}

/** How far a position is from the nearest point of the straight line between two others. */
function distanceToSegment(p: Position, from: Position, to: Position): number {
    const [dx, dy] = [to.x - from.x, to.y - from.y];
    const lengthSquared = dx * dx + dy * dy;
    const t = lengthSquared === 0 ? 0 : ((p.x - from.x) * dx + (p.y - from.y) * dy) / lengthSquared;
    const along = Math.min(Math.max(t, 0), 1);
    return distance(p, { x: from.x + along * dx, y: from.y + along * dy });
}

/** Where a transfer's bullets are, in their order, or null if one is not in the document. */
export function transferPositions(doc: MapDocument, transfer: Transfer): Position[] | null {
    const positions = transfer.bullets.flatMap((id) => bulletPosition(doc, id) ?? []);
    return positions.length === transfer.bullets.length ? positions : null;
}

/**
 * The path of a transfer between bullets at these positions, the first being the one its trunk is placed from.
 *
 * The trunk goes as far as the outermost legs, and turns into them: they are
 * one stroke, whose corners are rounded. The legs between them meet
 * the trunk at a T, so each is a stroke of its own. So are legs at an end of the
 * trunk that go both ways from it, or beside a bullet that is on it.
 */
export function traceTransfer(positions: readonly Position[], { axis, offset }: TransferTrunk): TransferPath {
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
