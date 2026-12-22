import type { Bullet } from "./bullet";
import type { Point } from "./point";
import type { Station } from "./station";

/** Schema version of the map document. Bump when its JSON shape changes. */
export const MAP_DOCUMENT_VERSION = 3;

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
    bullets: Bullet[]; // TODO: bullets will not be "free-floating" like this, and only exist within stations
    stations: Station[];
};

export type { MapDocument };

export function createMapDocument(bullets: Bullet[] = [], stations: Station[] = []): MapDocument {
    return { version: MAP_DOCUMENT_VERSION, bullets, stations };
}

/** Whether a bullet, free or in a station, already sits in the cell. */
export function isCellOccupied(doc: MapDocument, p: Point): boolean {
    const at = (b: Bullet) => b.point.x === p.x && b.point.y === p.y;
    return doc.bullets.some(at) || doc.stations.some((s) => s.bullets.some(at));
}
