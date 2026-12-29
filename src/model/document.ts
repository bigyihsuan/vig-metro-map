import { splitLines, type Line } from "./line";
import { cellAt, distance, type Position } from "./point";
import type { Service } from "./service";
import { bulletPositions, isValidStation, slotPosition, type Station } from "./station";
import { transfersWithout, type Transfer } from "./transfer";

/** Schema version of the map document. Bump when its JSON shape changes. */
export const MAP_DOCUMENT_VERSION = 18;

/**
 * The editable map: the single source of truth that the SVG is rendered
 * from, autosaved and imported/exported as JSON.
 *
 * Plain data, so `JSON.parse(JSON.stringify(doc))` gives back an equivalent
 * document. Editor state (pan, zoom, selection) does not belong here.
 *
 * Named MapDocument rather than Document to avoid clashing with the DOM's
 * global `Document` type.
 */
type MapDocument = {
    /** Schema version, for migrating older saved documents. */
    version: number;
    stations: Station[];
    /** Lines between bullets, drawn beneath the stations by layer, and in this order within one. */
    lines: Line[];
    /** Services, which lines belong to by ID. They hold a symbol, a line color and style, a bullet shape, and big bullets. */
    services: Service[];
    /** Transfers between bullets of different stations, drawn over the lines and beneath the stations. */
    transfers: Transfer[];
};

export type { MapDocument };

export function createMapDocument(
    stations: Station[] = [],
    lines: Line[] = [],
    services: Service[] = [],
    transfers: Transfer[] = [],
): MapDocument {
    return { version: MAP_DOCUMENT_VERSION, stations, lines, services, transfers };
}

/** Bullets closer than this, in cells, overlap. Just under 1, to forgive rounding. */
const MIN_BULLET_DISTANCE = 1 - 1e-6;

/** Whether bullets at two positions would overlap: their centers are less than one cell apart. */
export function bulletsOverlap(a: Position, b: Position): boolean {
    return distance(a, b) < MIN_BULLET_DISTANCE;
}

/** Whether a bullet at `p` would overlap a bullet of any station, other than the one with ID `except`. */
export function isOccupied(doc: MapDocument, p: Position, except?: string): boolean {
    return doc.stations.some((s) => s.id !== except && bulletPositions(s).some((q) => bulletsOverlap(p, q)));
}

/**
 * The document with the station of the same ID replaced by `station`, or null
 * if one of its bullets would overlap a bullet of another station. Lines are
 * divided at the bullets that end up on them.
 */
export function placeStation(doc: MapDocument, station: Station): MapDocument | null {
    if (bulletPositions(station).some((p) => isOccupied(doc, p, station.id))) return null;
    const stations = doc.stations.map((s) => (s.id === station.id ? station : s));
    return splitLines({ ...doc, stations }, new Set([station.id]));
}

/**
 * The document without the station with this ID, its bullets, the lines
 * that start or end at them, and their part in transfers (see `transfersWithout`). Unchanged if there is no such station.
 */
export function deleteStation(doc: MapDocument, id: string): MapDocument {
    const station = doc.stations.find((s) => s.id === id);
    if (!station) return doc;
    const bullets = new Set(station.bullets.map((b) => b.id));
    return {
        ...doc,
        stations: doc.stations.filter((s) => s !== station),
        lines: doc.lines.filter((line) => !bullets.has(line.from) && !bullets.has(line.to)),
        transfers: transfersWithout(doc, bullets),
    };
}

/** The document without the line with this ID. Unchanged if there is no such line. */
export function deleteLine(doc: MapDocument, id: string): MapDocument {
    const lines = doc.lines.filter((line) => line.id !== id);
    return lines.length === doc.lines.length ? doc : { ...doc, lines };
}

/**
 * The document without the bullet with this ID, the lines that start or
 * end at it, and its part in transfers (see `transfersWithout`). Null if its station cannot do without it: it is the only bullet,
 * the others would not make a line or L shape, or they would overlap another
 * station's bullets. Unchanged if there is no such bullet.
 *
 * The station's anchor stays, even where the bullet was on it, unless the new
 * shape has no place for it there: then it goes to one of the other bullets.
 */
export function deleteBullet(doc: MapDocument, id: string): MapDocument | null {
    const station = doc.stations.find((s) => s.bullets.some((b) => b.id === id));
    if (!station) return doc;
    const without = withoutBullet(station, id);
    if (!without) return null;
    const lines = doc.lines.filter((line) => line.from !== id && line.to !== id);
    return placeStation({ ...doc, lines, transfers: transfersWithout(doc, new Set([id])) }, without);
}

/** A station without one of its bullets, or null if the others make no valid station. */
function withoutBullet(station: Station, id: string): Station | null {
    const bullets = station.bullets.filter((b) => b.id !== id);
    if (bullets.length === 0) return null;
    const points = bullets.map((b) => b.point);
    if (isValidStation(station.anchor, points)) return { ...station, bullets };

    const [slot] = points;
    if (!isValidStation(slot, points)) return null;
    // The anchor has to be on a cell, which a slot of a diagonal station may not be.
    const anchor = cellAt(slotPosition(station, slot));
    const shift = { x: anchor.x - slot.x, y: anchor.y - slot.y };
    return {
        ...station,
        anchor,
        bullets: bullets.map((b) => ({ ...b, point: { x: b.point.x + shift.x, y: b.point.y + shift.y } })),
    };
}
