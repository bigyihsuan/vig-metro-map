import type { Point } from "./point";
import type { Station } from "./station";

/** Schema version of the map document. Bump when its JSON shape changes. */
export const MAP_DOCUMENT_VERSION = 6;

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
};

export type { MapDocument };

export function createMapDocument(stations: Station[] = []): MapDocument {
    return { version: MAP_DOCUMENT_VERSION, stations };
}

/** Whether a bullet of any station already sits in the cell. */
export function isCellOccupied(doc: MapDocument, p: Point): boolean {
    return doc.stations.some((s) => s.bullets.some((b) => b.point.x === p.x && b.point.y === p.y));
}
