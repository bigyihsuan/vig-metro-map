import type { Bullet } from "./bullet";
import type { MapDocument } from "./document";
import type { Station } from "./station";

/**
 * Points at one clickable element of a map document by its ID, so it stays
 * valid while other elements are added, removed or reordered. Editor state,
 * not map content.
 */
type ElementRef =
    /** A bullet, free-floating or in a station. */
    | { kind: "bullet"; id: string }
    /** The label of the station with this ID. */
    | { kind: "stationLabel"; station: string };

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

/** Every bullet in the document, free-floating and in stations. */
function allBullets(doc: MapDocument): Bullet[] {
    return [...doc.bullets, ...doc.stations.flatMap((s) => s.bullets)];
}

/** The bullet a ref points at, or undefined if it points at no bullet. */
export function getBullet(doc: MapDocument, ref: ElementRef): Bullet | undefined {
    return ref.kind === "bullet" ? allBullets(doc).find((b) => b.id === ref.id) : undefined;
}

/** The station a ref points at, or undefined if it points at no station. */
export function getStation(doc: MapDocument, ref: ElementRef): Station | undefined {
    return ref.kind === "stationLabel" ? doc.stations.find((s) => s.id === ref.station) : undefined;
}

/** The station that owns a bullet, or undefined for a free-floating bullet. */
export function getBulletStation(doc: MapDocument, bullet: Bullet): Station | undefined {
    return bullet.station === null ? undefined : doc.stations.find((s) => s.id === bullet.station);
}

/** Whether the element a ref points at exists in the document. */
export function elementExists(doc: MapDocument, ref: ElementRef): boolean {
    return ref.kind === "stationLabel" ? getStation(doc, ref) !== undefined : getBullet(doc, ref) !== undefined;
}

/**
 * The document with the bullet whose ID matches `bullet.id` replaced by
 * `bullet`. Unchanged if there is no such bullet.
 */
export function replaceBullet(doc: MapDocument, bullet: Bullet): MapDocument {
    const swap = (bullets: Bullet[]) => {
        const i = bullets.findIndex((b) => b.id === bullet.id);
        return i === -1 ? bullets : bullets.with(i, bullet);
    };
    const bullets = swap(doc.bullets);
    if (bullets !== doc.bullets) return { ...doc, bullets };
    const i = doc.stations.findIndex((s) => s.bullets.some((b) => b.id === bullet.id));
    if (i === -1) return doc;
    const station = doc.stations[i];
    return { ...doc, stations: doc.stations.with(i, { ...station, bullets: swap(station.bullets) }) };
}

/** The document with a station's name replaced. Unchanged if there is no such station. */
export function renameStation(doc: MapDocument, stationId: string, name: string): MapDocument {
    const i = doc.stations.findIndex((s) => s.id === stationId);
    if (i === -1) return doc;
    const station = doc.stations[i];
    return { ...doc, stations: doc.stations.with(i, { ...station, label: { ...station.label, name } }) };
}
