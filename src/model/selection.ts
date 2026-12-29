import type { MapDocument } from "./document";
import { elementExists, encodeElementRef, type ElementRef } from "./elementRef";

/**
 * What the Inspect tool has selected: one element, or a group of two or more
 * whole stations, by ID in the order they were added. Editor state, not map content.
 */
type Selection = ElementRef | { kind: "stations"; stations: readonly string[] };

export type { Selection };

/**
 * The selection of the given stations: none for no stations, one station's
 * label for one, and a group for more.
 */
export function stationsSelection(stations: readonly string[]): Selection | null {
    if (stations.length === 0) return null;
    if (stations.length === 1) return { kind: "stationLabel", station: stations[0] };
    return { kind: "stations", stations };
}

/** The IDs of the stations a selection touches: an element's own station, or the group's. A line or a transfer touches none. */
export function selectionStations(doc: MapDocument, selection: Selection | null): string[] {
    if (selection === null) return [];
    switch (selection.kind) {
        case "stations":
            return [...selection.stations];
        case "stationLabel":
            return [selection.station];
        case "bullet": {
            const station = doc.stations.find((s) => s.bullets.some((b) => b.id === selection.id));
            return station ? [station.id] : [];
        }
        case "line":
        case "transfer":
            return [];
    }
}

/**
 * The selection with a whole station added to it as a group, or
 * taken out of it if the selection already touches that station. A selected
 * element counts as its station.
 */
export function toggleStation(doc: MapDocument, selection: Selection | null, station: string): Selection | null {
    const current = selectionStations(doc, selection);
    const next = current.includes(station) ? current.filter((s) => s !== station) : [...current, station];
    return stationsSelection(next);
}

/**
 * The selection without what has left the document: null if its element has,
 * and a group without its missing stations.
 */
export function selectionInDocument(doc: MapDocument, selection: Selection | null): Selection | null {
    if (selection === null) return null;
    if (selection.kind !== "stations") return elementExists(doc, selection) ? selection : null;
    const present = selection.stations.filter((id) => doc.stations.some((s) => s.id === id));
    return present.length === selection.stations.length ? selection : stationsSelection(present);
}

export function encodeSelection(selection: Selection): string {
    return selection.kind === "stations" ? JSON.stringify(selection) : encodeElementRef(selection);
}

export function sameSelection(a: Selection | null, b: Selection | null): boolean {
    return a === b || (a !== null && b !== null && encodeSelection(a) === encodeSelection(b));
}
