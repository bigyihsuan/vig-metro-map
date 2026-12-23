import type { MapDocument } from "./document";
import type { ElementRef } from "./elementRef";
import type { Point } from "./point";
import { isValidStationLayout, type Station } from "./station";

/**
 * What the Move tool carries: one bullet, one station's label, or a whole
 * station (its bullets and its label). Editor state, not map content.
 */
type MoveSubject = ElementRef | { kind: "station"; station: string };

export type { MoveSubject };

/** The station a subject belongs to, or undefined if it is not in the document. */
export function moveSubjectStation(doc: MapDocument, subject: MoveSubject): Station | undefined {
    if (subject.kind === "bullet") return doc.stations.find((s) => s.bullets.some((b) => b.id === subject.id));
    return doc.stations.find((s) => s.id === subject.station);
}

/**
 * The document with `subject` moved by `offset` cells, or null if it may not go there.
 *
 * - A label may go anywhere: labels do not block cells.
 * - A bullet may go to an empty cell where its station stays a single, line
 *   or L shape. Moved onto another bullet of its own station, the two swap places.
 * - A station may go where each of its bullets lands on an empty cell or one
 *   the station already holds; its label moves with it.
 *
 * Bullets of other stations always block. A zero offset changes nothing and is allowed.
 */
export function moveElement(doc: MapDocument, subject: MoveSubject, offset: Point): MapDocument | null {
    const station = moveSubjectStation(doc, subject);
    if (!station) return null;
    if (offset.x === 0 && offset.y === 0) return doc;
    const moved = movedStation(doc, station, subject, offset);
    if (!moved) return null;
    return { ...doc, stations: doc.stations.map((s) => (s.id === station.id ? moved : s)) };
}

function movedStation(doc: MapDocument, station: Station, subject: MoveSubject, offset: Point): Station | null {
    const label = { ...station.label, point: add(station.label.point, offset) };
    switch (subject.kind) {
        case "stationLabel":
            return { ...station, label };

        case "station": {
            const bullets = station.bullets.map((b) => ({ ...b, point: add(b.point, offset) }));
            if (bullets.some((b) => heldByOtherStation(doc, station.id, b.point))) return null;
            return { ...station, label, bullets };
        }

        case "bullet": {
            const bullet = station.bullets.find((b) => b.id === subject.id);
            if (!bullet) return null;
            const to = add(bullet.point, offset);
            const sibling = station.bullets.find((b) => samePoint(b.point, to));
            if (sibling) {
                // A swap keeps the same cells filled, so the shape stays valid.
                const bullets = station.bullets.map((b) =>
                    b.id === bullet.id ? { ...b, point: to } : b.id === sibling.id ? { ...b, point: bullet.point } : b,
                );
                return { ...station, bullets };
            }
            if (heldByOtherStation(doc, station.id, to)) return null;
            const bullets = station.bullets.map((b) => (b.id === bullet.id ? { ...b, point: to } : b));
            return isValidStationLayout(bullets.map((b) => b.point)) ? { ...station, bullets } : null;
        }
    }
}

/** Whether a bullet of a station other than `stationId` sits in the cell. */
function heldByOtherStation(doc: MapDocument, stationId: string, p: Point): boolean {
    return doc.stations.some((s) => s.id !== stationId && s.bullets.some((b) => samePoint(b.point, p)));
}

function add(a: Point, b: Point): Point {
    return { x: a.x + b.x, y: a.y + b.y };
}

function samePoint(a: Point, b: Point): boolean {
    return a.x === b.x && a.y === b.y;
}
