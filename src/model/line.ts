import { v4 as uuidv4 } from "uuid";
import type { Bullet } from "./bullet";
import type { MapDocument } from "./document";
import { getBullet, getBulletStation } from "./elementRef";
import { distance, type Position } from "./point";
import { bulletPositions, slotPosition } from "./station";

/**
 * A straight line between two bullets. Its ends are the bullets' IDs, not
 * positions, so it follows them when they move. Plain data.
 */
type Line = {
    /** Stable unique ID (UUID v4), for referring to the line across edits. */
    id: string;
    /** Hex color. */
    color: string;
    /** ID of the bullet the line starts at. */
    from: string;
    /** ID of the bullet the line ends at. */
    to: string;
};

/** Where a line's ends are on the map. */
type LineEnds = { from: Position; to: Position };

export type { Line, LineEnds };

/** A line between two bullets, to begin with in the color of the one it starts at. */
export function createLine(from: Bullet, to: Bullet): Line {
    return { id: uuidv4(), color: from.color, from: from.id, to: to.id };
}

/**
 * Whether a new line may join two bullets: they are different bullets with the
 * same symbol, and no line joins them already, in either direction.
 */
export function canConnect(doc: MapDocument, a: Bullet, b: Bullet): boolean {
    if (a.id === b.id || a.symbol !== b.symbol) return false;
    return !bulletLines(doc, a.id).some((line) => line.from === b.id || line.to === b.id);
}

/** The document with a new line added. Unchanged if its bullets are missing or may not be joined. */
export function addLine(doc: MapDocument, line: Line): MapDocument {
    const from = getBullet(doc, { kind: "bullet", id: line.from });
    const to = getBullet(doc, { kind: "bullet", id: line.to });
    return from && to && canConnect(doc, from, to) ? { ...doc, lines: [...doc.lines, line] } : doc;
}

/** The lines that start or end at the bullet with this ID. */
export function bulletLines(doc: MapDocument, bullet: string): Line[] {
    return doc.lines.filter((line) => line.from === bullet || line.to === bullet);
}

/** The document with a line's color replaced. Unchanged if there is no such line. */
export function recolorLine(doc: MapDocument, id: string, color: string): MapDocument {
    const i = doc.lines.findIndex((line) => line.id === id);
    return i === -1 ? doc : { ...doc, lines: doc.lines.with(i, { ...doc.lines[i], color }) };
}

/** Where a line is on the map, or null if one of its bullets is not in the document. */
export function lineEnds(doc: MapDocument, line: Line): LineEnds | null {
    const from = bulletPosition(doc, line.from);
    const to = bulletPosition(doc, line.to);
    return from && to && { from, to };
}

/** Where the bullet with this ID is on the map, or null if it is not in the document. */
export function bulletPosition(doc: MapDocument, id: string): Position | null {
    const bullet = getBullet(doc, { kind: "bullet", id });
    const station = bullet && getBulletStation(doc, bullet);
    return station ? slotPosition(station, bullet.point) : null;
}

/** The bullet drawn at a position on the map, if any: the position is within its 1/2 cell radius. */
export function bulletAt(doc: MapDocument, position: Position): Bullet | undefined {
    for (const station of doc.stations) {
        const i = bulletPositions(station).findIndex((p) => distance(p, position) <= 0.5);
        if (i !== -1) return station.bullets[i];
    }
    return undefined;
}

/**
 * Lines grouped so that lines meeting at a bullet, directly or through other
 * lines, are together. Groups are in the order of their first lines.
 */
export function joinedLines(lines: readonly Line[]): Line[][] {
    let groups: Line[][] = [];
    for (const line of lines) {
        const meets = (group: Line[]) =>
            group.some((l) => [l.from, l.to].some((end) => end === line.from || end === line.to));
        const [first, ...rest] = groups.filter(meets);
        if (!first) {
            groups.push([line]);
            continue;
        }
        // The line may join groups that were apart until now.
        const merged = [...first, ...rest.flat(), line];
        groups = groups.filter((g) => !rest.includes(g)).map((g) => (g === first ? merged : g));
    }
    return groups;
}
