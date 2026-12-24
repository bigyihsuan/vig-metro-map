import type { MapDocument } from "./document";
import type { ElementRef } from "./elementRef";
import type { Point } from "./point";
import { isValidStationLayout, type Station } from "./station";

/**
 * What the Move tool carries: one bullet, one station's label, or a group of
 * whole stations (their bullets and labels). Editor state, not map content.
 */
type MoveSubject = ElementRef | { kind: "stations"; stations: readonly string[] };

export type { MoveSubject };

/** The stations a subject belongs to that are in the document, in document order. */
export function moveSubjectStations(doc: MapDocument, subject: MoveSubject): Station[] {
    switch (subject.kind) {
        case "bullet":
            return doc.stations.filter((s) => s.bullets.some((b) => b.id === subject.id));
        case "stationLabel":
            return doc.stations.filter((s) => s.id === subject.station);
        case "stations":
            return doc.stations.filter((s) => subject.stations.includes(s.id));
    }
}

/**
 * The document with `subject` moved by `offset` cells, or null if it may not go there.
 *
 * - A label may go anywhere: labels do not block cells.
 * - A bullet may go to an empty cell where its station stays a single, line
 *   or L shape. Moved onto another bullet of its own station, the two swap places.
 * - A group of stations may go where each of their bullets lands on an empty
 *   cell or one the group already holds; their labels move with them.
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
            bullets: station.bullets.map((b) => ({ ...b, point: add(b.point, offset) })),
        }));
    }

    const [station] = stations;
    const moved = movedPart(doc, station, subject, offset);
    if (!moved) return null;
    return { ...doc, stations: doc.stations.map((s) => (s.id === station.id ? moved : s)) };
}

/**
 * The document with each station whose ID is in `ids` replaced by
 * `transform(station)`, or null if a bullet of a transformed station lands on
 * a bullet of a station outside the group, or on another of the group's bullets.
 */
export function transformStations(
    doc: MapDocument,
    ids: ReadonlySet<string>,
    transform: (station: Station) => Station,
): MapDocument | null {
    const blocked = new Set(
        doc.stations.filter((s) => !ids.has(s.id)).flatMap((s) => s.bullets.map((b) => cellKey(b.point))),
    );
    const stations = doc.stations.map((s) => (ids.has(s.id) ? transform(s) : s));
    for (const s of stations) {
        if (!ids.has(s.id)) continue;
        for (const b of s.bullets) {
            const key = cellKey(b.point);
            if (blocked.has(key)) return null;
            blocked.add(key);
        }
    }
    return { ...doc, stations };
}

/** A station with one bullet or its label moved. */
function movedPart(doc: MapDocument, station: Station, subject: ElementRef, offset: Point): Station | null {
    switch (subject.kind) {
        case "stationLabel":
            return { ...station, label: { ...station.label, point: add(station.label.point, offset) } };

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

function cellKey(p: Point): string {
    return `${p.x},${p.y}`;
}

function add(a: Point, b: Point): Point {
    return { x: a.x + b.x, y: a.y + b.y };
}

function samePoint(a: Point, b: Point): boolean {
    return a.x === b.x && a.y === b.y;
}
