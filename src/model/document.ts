import type { Bullet } from "./bullet";

/** Schema version of the map document. Bump when its JSON shape changes. */
export const MAP_DOCUMENT_VERSION = 1;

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
};

export type { MapDocument };

export function createMapDocument(bullets: Bullet[] = []): MapDocument {
    return { version: MAP_DOCUMENT_VERSION, bullets };
}
