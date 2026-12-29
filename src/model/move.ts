import { bulletsOverlap, placeStation, type MapDocument } from "./document";
import type { ElementRef } from "./elementRef";
import { splitLines } from "./line";
import { cellAt, type Point, type Position } from "./point";
import { bulletPositions, isValidStation, nearestSlot, slotPosition, type Station } from "./station";

/**
 * What the Move tool carries: one bullet, one station's label, or a group of
 * whole stations (their bullets and labels). Editor state, not map content.
 */
type MoveSubject = ElementRef | { kind: "stations"; stations: readonly string[] };

export type { MoveSubject };

/** The stations a subject belongs to that are in the document, in document order. A line or a transfer has none, so it cannot be moved. */
export function moveSubjectStations(doc: MapDocument, subject: MoveSubject): Station[] {
    switch (subject.kind) {
        case "bullet":
            return doc.stations.filter((s) => s.bullets.some((b) => b.id === subject.id));
        case "stationLabel":
            return doc.stations.filter((s) => s.id === subject.station);
        case "line":
        case "transfer":
            return [];
        case "stations":
            return doc.stations.filter((s) => subject.stations.includes(s.id));
    }
}

/**
 * The document with `subject`, grabbed at the cell `grab`, put down with the
 * pointer at `target`, or null if it may not go there. A station's only bullet,
 * a label and whole stations move by whole cells, as far as the pointer has.
 * Any other bullet goes to its station's slot nearest the pointer. What may go
 * where is up to `moveElement`.
 */
export function moveElementTo(
    doc: MapDocument,
    subject: MoveSubject,
    grab: Point,
    target: Position,
): MapDocument | null {
    const offset = sub(cellAt(target), grab);
    if (subject.kind !== "bullet") return moveElement(doc, subject, offset);
    const [station] = moveSubjectStations(doc, subject);
    const bullet = station?.bullets.find((b) => b.id === subject.id);
    if (!bullet) return null;
    if (station.bullets.length === 1) return moveElement(doc, subject, offset);

    const slot = nearestSlot({ slot: station.anchor, position: station.anchor }, target, (p) => {
        const moved = moveElement(doc, subject, sub(p, bullet.point))?.stations.find((s) => s.id === station.id);
        return moved ? slotPosition(moved, p) : null;
    });
    return slot && moveElement(doc, subject, sub(slot, bullet.point));
}

/**
 * The document with `subject` moved by `offset`, or null if it may not go there.
 *
 * - A label may go anywhere: labels do not block cells.
 * - A bullet may go to an empty slot of its station, where the station stays a
 *   line or L shape. Moved onto another bullet of its own station, the two swap
 *   places. The station's anchor stays, unless the bullet was on it and the new
 *   shape has no place for it there: then it goes with the bullet.
 * - A station's only bullet may go anywhere empty, and takes the anchor along.
 * - A group of stations may go where none of their bullets overlaps one
 *   outside the group; their labels move with them.
 *
 * Bullets of stations outside the subject always block. A zero offset changes
 * nothing and is allowed.
 */
export function moveElement(doc: MapDocument, subject: MoveSubject, offset: Point): MapDocument | null {
    const stations = moveSubjectStations(doc, subject);
    if (stations.length === 0) return null;
    if (offset.x === 0 && offset.y === 0) return doc;

    if (subject.kind === "stations") {
        return transformStations(doc, new Set(stations.map((s) => s.id)), (station) => ({
            ...station,
            label: { ...station.label, point: add(station.label.point, offset) },
            anchor: add(station.anchor, offset),
            bullets: station.bullets.map((b) => ({ ...b, point: add(b.point, offset) })),
        }));
    }

    const [station] = stations;
    if (subject.kind === "stationLabel") {
        const label = { ...station.label, point: add(station.label.point, offset) };
        return { ...doc, stations: doc.stations.map((s) => (s.id === station.id ? { ...s, label } : s)) };
    }
    const moved = moveBullet(station, subject.id, offset);
    return moved && placeStation(doc, moved);
}

/**
 * The document with each station whose ID is in `ids` replaced by
 * `transform(station)`, or null if a bullet of a transformed station overlaps
 * a bullet of a station outside the group, or another of the group's bullets.
 * Lines are divided at the bullets that end up on them.
 */
export function transformStations(
    doc: MapDocument,
    ids: ReadonlySet<string>,
    transform: (station: Station) => Station,
): MapDocument | null {
    const stations = doc.stations.map((s) => (ids.has(s.id) ? transform(s) : s));
    const blocked = stations.filter((s) => !ids.has(s.id)).flatMap(bulletPositions);
    for (const s of stations) {
        if (!ids.has(s.id)) continue;
        for (const p of bulletPositions(s)) {
            if (blocked.some((q) => bulletsOverlap(p, q))) return null;
            blocked.push(p);
        }
    }
    return splitLines({ ...doc, stations }, ids);
}

/** A station with one of its bullets moved, or null if that breaks its shape. */
function moveBullet(station: Station, id: string, offset: Point): Station | null {
    const bullet = station.bullets.find((b) => b.id === id);
    if (!bullet) return null;
    const to = add(bullet.point, offset);
    const sibling = station.bullets.find((b) => samePoint(b.point, to));
    const bullets = station.bullets.map((b) =>
        b === bullet ? { ...b, point: to } : b === sibling ? { ...b, point: bullet.point } : b,
    );
    // A swap keeps the same slots filled, so the shape stays valid.
    if (sibling) return { ...station, bullets };
    if (bullets.length === 1) return { ...station, anchor: add(station.anchor, offset), bullets };

    const points = bullets.map((b) => b.point);
    if (isValidStation(station.anchor, points)) return { ...station, bullets };
    if (samePoint(bullet.point, station.anchor) && isValidStation(to, points)) {
        return { ...station, anchor: to, bullets };
    }
    return null;
}

function add(a: Point, b: Point): Point {
    return { x: a.x + b.x, y: a.y + b.y };
}

function sub(a: Point, b: Point): Point {
    return { x: a.x - b.x, y: a.y - b.y };
}

function samePoint(a: Point, b: Point): boolean {
    return a.x === b.x && a.y === b.y;
}
