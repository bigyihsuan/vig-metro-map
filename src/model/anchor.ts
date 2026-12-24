import { placeStation, type MapDocument } from "./document";
import { cellAt, type Point, type Position } from "./point";
import { isValidStation, nearestSlot, slotPosition, type Station } from "./station";

/**
 * The document with a station anchored at its slot nearest to `target`, or null
 * if there is no slot there for its anchor (see `isValidStation`), or a bullet
 * would overlap another station's.
 *
 * The bullets keep their places relative to each other. The new anchor has to
 * be on the center of a cell, so if its slot was off the grid, the whole
 * station shifts to put it on the nearest one, less than a cell away.
 */
export function moveAnchorTo(doc: MapDocument, stationId: string, target: Position): MapDocument | null {
    const station = doc.stations.find((s) => s.id === stationId);
    if (!station) return null;
    const slot = nearestSlot(firstBullet(station), target, (p) => anchorPosition(station, p));
    const position = slot && anchorPosition(station, slot);
    if (!position) return null;

    const cell = cellAt(position);
    const shift = { x: cell.x - slot.x, y: cell.y - slot.y };
    return placeStation(doc, {
        ...station,
        anchor: cell,
        bullets: station.bullets.map((b) => ({ ...b, point: { x: b.point.x + shift.x, y: b.point.y + shift.y } })),
    });
}

/** The slot and position of a station's first bullet, which stays put while an anchor is chosen. */
function firstBullet(station: Station): { slot: Point; position: Position } {
    const slot = station.bullets[0].point;
    return { slot, position: slotPosition(station, slot) };
}

/** Where a slot would be on the map as the station's anchor, before it is put on a cell; null if it cannot be. */
function anchorPosition(station: Station, slot: Point): Position | null {
    if (
        !isValidStation(
            slot,
            station.bullets.map((b) => b.point),
        )
    ) {
        return null;
    }
    // Measured from the first bullet: a lone bullet's slots may turn diagonal, or stop being so.
    const first = firstBullet(station);
    const from = slotPosition({ ...station, anchor: slot }, first.slot);
    return { x: first.position.x + slot.x - from.x, y: first.position.y + slot.y - from.y };
}
