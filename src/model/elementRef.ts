import type { Bullet } from "./bullet";
import type { MapDocument } from "./document";
import type { Station } from "./station";

/**
 * Points at one clickable element of a map document, by its position in the
 * document's lists. Editor state, not map content.
 */
type ElementRef =
    /** A free-floating bullet, `doc.bullets[index]`. */
    | { kind: "bullet"; index: number }
    /** A bullet in a station, `doc.stations[station].bullets[bullet]`. */
    | { kind: "stationBullet"; station: number; bullet: number }
    /** A station's label, `doc.stations[station].label`. */
    | { kind: "stationLabel"; station: number };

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
    switch (ref.kind) {
        case "bullet":
            return doc.bullets[ref.index];
        case "stationBullet":
            return doc.stations[ref.station]?.bullets[ref.bullet];
        case "stationLabel":
            return undefined;
    }
}

/** The station a ref's element belongs to, if any. */
export function getStation(doc: MapDocument, ref: ElementRef): Station | undefined {
    return ref.kind === "bullet" ? undefined : doc.stations[ref.station];
}

/** Whether the element a ref points at exists in the document. */
export function elementExists(doc: MapDocument, ref: ElementRef): boolean {
    return ref.kind === "stationLabel" ? getStation(doc, ref) !== undefined : getBullet(doc, ref) !== undefined;
}

/** The document with the bullet a ref points at replaced. Unchanged if it points at no bullet. */
export function replaceBullet(doc: MapDocument, ref: ElementRef, bullet: Bullet): MapDocument {
    if (ref.kind === "bullet") {
        if (!doc.bullets[ref.index]) return doc;
        return { ...doc, bullets: doc.bullets.map((b, i) => (i === ref.index ? bullet : b)) };
    }
    if (ref.kind === "stationBullet") {
        if (!doc.stations[ref.station]?.bullets[ref.bullet]) return doc;
        return {
            ...doc,
            stations: doc.stations.map((s, i) =>
                i === ref.station ? { ...s, bullets: s.bullets.map((b, j) => (j === ref.bullet ? bullet : b)) } : s,
            ),
        };
    }
    return doc;
}

/** The document with a station's name replaced. Unchanged if there is no such station. */
export function renameStation(doc: MapDocument, station: number, name: string): MapDocument {
    if (!doc.stations[station]) return doc;
    return {
        ...doc,
        stations: doc.stations.map((s, i) => (i === station ? { ...s, label: { ...s.label, name } } : s)),
    };
}
