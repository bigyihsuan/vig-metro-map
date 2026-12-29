import type { Bullet } from "./bullet";
import type { MapDocument } from "./document";
import type { Line } from "./line";
import type { LabelAlign, Station } from "./station";
import type { Transfer } from "./transfer";

/**
 * Points at one clickable element of a map document by its ID, so it stays
 * valid while other elements are added, removed or reordered. Editor state,
 * not map content.
 */
type ElementRef =
    /** A bullet of a station. */
    | { kind: "bullet"; id: string }
    /** The label of the station with this ID. */
    | { kind: "stationLabel"; station: string }
    /** A line. */
    | { kind: "line"; id: string }
    /** A transfer between stations. */
    | { kind: "transfer"; id: string };

export type { ElementRef };

/** Attribute that tags a rendered element with its encoded ElementRef. */
export const ELEMENT_REF_ATTRIBUTE = "data-element-ref";

export function encodeElementRef(ref: ElementRef): string {
    return JSON.stringify(ref);
}

export function decodeElementRef(encoded: string): ElementRef | null {
    try {
        const ref = JSON.parse(encoded) as ElementRef;
        return typeof ref === "object" && ref !== null && "kind" in ref ? ref : null;
    } catch {
        return null;
    }
}

/**
 * Props that make a rendered SVG element clickable as `ref`: they tag it, and
 * turn its pointer events back on inside the grid's pointer-transparent SVG.
 */
export function elementRefProps(ref: ElementRef) {
    return {
        [ELEMENT_REF_ATTRIBUTE]: encodeElementRef(ref),
        style: { pointerEvents: "visiblePainted" },
    } as const;
}

/** The ElementRef of the element tagged at or above `target`, if any. */
export function elementRefAt(target: Element): ElementRef | null {
    const tagged = target.closest(`[${ELEMENT_REF_ATTRIBUTE}]`);
    const encoded = tagged?.getAttribute(ELEMENT_REF_ATTRIBUTE);
    return encoded ? decodeElementRef(encoded) : null;
}

/** The bullet a ref points at, or undefined if it points at no bullet. */
export function getBullet(doc: MapDocument, ref: ElementRef): Bullet | undefined {
    if (ref.kind !== "bullet") return undefined;
    for (const station of doc.stations) {
        const bullet = station.bullets.find((b) => b.id === ref.id);
        if (bullet) return bullet;
    }
    return undefined;
}

/** The station a ref points at, or undefined if it points at no station. */
export function getStation(doc: MapDocument, ref: ElementRef): Station | undefined {
    return ref.kind === "stationLabel" ? doc.stations.find((s) => s.id === ref.station) : undefined;
}

/** The line a ref points at, or undefined if it points at no line. */
export function getLine(doc: MapDocument, ref: ElementRef): Line | undefined {
    return ref.kind === "line" ? doc.lines.find((line) => line.id === ref.id) : undefined;
}

/** The transfer a ref points at, or undefined if it points at no transfer. */
export function getTransfer(doc: MapDocument, ref: ElementRef): Transfer | undefined {
    return ref.kind === "transfer" ? doc.transfers.find((t) => t.id === ref.id) : undefined;
}

/** The station that owns a bullet, or undefined if it is not in the document. */
export function getBulletStation(doc: MapDocument, bullet: Bullet): Station | undefined {
    return doc.stations.find((s) => s.id === bullet.station);
}

/** Whether the element a ref points at exists in the document. */
export function elementExists(doc: MapDocument, ref: ElementRef): boolean {
    return (getStation(doc, ref) ?? getBullet(doc, ref) ?? getLine(doc, ref) ?? getTransfer(doc, ref)) !== undefined;
}

/**
 * The document with the bullet whose ID matches `bullet.id` replaced by
 * `bullet`. Unchanged if there is no such bullet.
 */
export function replaceBullet(doc: MapDocument, bullet: Bullet): MapDocument {
    const i = doc.stations.findIndex((s) => s.bullets.some((b) => b.id === bullet.id));
    if (i === -1) return doc;
    const station = doc.stations[i];
    const bullets = station.bullets.map((b) => (b.id === bullet.id ? bullet : b));
    return { ...doc, stations: doc.stations.with(i, { ...station, bullets }) };
}

/**
 * The document with `bullet` added to the station named by its `station`.
 * Unchanged if there is no such station.
 */
export function addBullet(doc: MapDocument, bullet: Bullet): MapDocument {
    const i = doc.stations.findIndex((s) => s.id === bullet.station);
    if (i === -1) return doc;
    const station = doc.stations[i];
    return { ...doc, stations: doc.stations.with(i, { ...station, bullets: [...station.bullets, bullet] }) };
}

/** The document with a station's name replaced. Unchanged if there is no such station. */
export function renameStation(doc: MapDocument, stationId: string, name: string): MapDocument {
    const i = doc.stations.findIndex((s) => s.id === stationId);
    if (i === -1) return doc;
    const station = doc.stations[i];
    return { ...doc, stations: doc.stations.with(i, { ...station, label: { ...station.label, name } }) };
}

/** The document with a station's label aligned as given. Unchanged if there is no such station. */
export function alignStationLabel(doc: MapDocument, stationId: string, align: LabelAlign): MapDocument {
    const i = doc.stations.findIndex((s) => s.id === stationId);
    if (i === -1) return doc;
    const station = doc.stations[i];
    return { ...doc, stations: doc.stations.with(i, { ...station, label: { ...station.label, align } }) };
}

/** The document with the labels of the stations with these IDs hidden, or shown. Unchanged if they all are already. */
export function setLabelsHidden(doc: MapDocument, stationIds: readonly string[], hidden: boolean): MapDocument {
    const changes = (s: Station) => stationIds.includes(s.id) && (s.label.hidden ?? false) !== hidden;
    if (!doc.stations.some(changes)) return doc;
    // Only hidden labels say so.
    const value = hidden || undefined;
    return {
        ...doc,
        stations: doc.stations.map((s) => (changes(s) ? { ...s, label: { ...s.label, hidden: value } } : s)),
    };
}
