import { v4 as uuidv4 } from "uuid";
import type { Bullet } from "./bullet";
import type { Point } from "./point";

/**
 * A station's name and where it is drawn. The name may contain line breaks;
 * the point is the horizontal and vertical center of the text.
 */
type StationLabel = { name: string; point: Point };

type Station = {
    /** Stable unique ID (UUID v4), for referring to the station across edits. */
    id: string;
    label: StationLabel;
    /** The station's bullets, each with `station` set to this station's ID. */
    bullets: Bullet[];
};

/**
 * A station owning the given bullets, each given the station's ID as its
 * `station`. The ID is a new UUID v4 unless one is given.
 */

export function createStation(label: StationLabel, bullets: Bullet[], id: string = uuidv4()): Station {
    if (!isValidStationName(label.name)) {
        throw new Error(`Station name must not be blank, got "${label.name}"`);
    }
    if (bullets.length < 1) {
        throw new Error(`Station bullet list must have at least 1 bullet, got none`);
    }
    return {
        id,
        label,
        bullets: bullets.map((b) => ({ ...b, station: id })),
    };
}

/** A station name must have some visible text. */
export function isValidStationName(name: string): boolean {
    return name.trim() !== "";
}

/** A thick transfer bar, from one bullet's cell to another's. */
type TransferBar = { from: Point; to: Point };

/**
 * The thick transfer bars joining a station's bullets.
 *
 * Finds an anchor bullet from which every other bullet lies along at most two
 * straight arms (horizontal, vertical or 45 degrees), the arms either opposite
 * or at right angles. A line of bullets gets one bar end to end. An L gets one
 * bar along each arm, from its corner.
 *
 * A station whose bullets fit no line or L falls back to one bar from the
 * top-left-most bullet to the bottom-right-most bullet. A single bullet has no bars.
 */
export function stationTransferBars(station: Station): TransferBar[] {
    const points = station.bullets.map((b) => b.point);
    if (points.length < 2) return [];

    for (const anchor of points) {
        const arms = armsFrom(anchor, points);
        if (!arms) continue;
        if (arms.length === 1) return [{ from: anchor, to: arms[0].end }];
        const [a, b] = arms;
        const dot = a.dx * b.dx + a.dy * b.dy;
        // Opposite arms: the anchor is mid-line, so one bar joins the two ends.
        if (a.dx === -b.dx && a.dy === -b.dy) return [{ from: a.end, to: b.end }];
        if (dot === 0) return arms.map(({ end }) => ({ from: anchor, to: end }));
    }

    const byPosition = [...points].sort((a, b) => a.y - b.y || a.x - b.x);
    return [{ from: byPosition[0], to: byPosition[byPosition.length - 1] }];
}

/** A straight run of bullets out from an anchor: its unit direction and farthest bullet. */
type Arm = { dx: number; dy: number; end: Point; length: number };

/**
 * The arms from `anchor` that reach every point, or null if some point is not
 * on a horizontal, vertical or 45-degree line from it, or there are more than two arms.
 */
function armsFrom(anchor: Point, points: Point[]): Arm[] | null {
    const arms = new Map<string, Arm>();
    for (const p of points) {
        const dx = p.x - anchor.x;
        const dy = p.y - anchor.y;
        if (dx === 0 && dy === 0) continue;
        if (dx !== 0 && dy !== 0 && Math.abs(dx) !== Math.abs(dy)) return null;
        const arm = { dx: Math.sign(dx), dy: Math.sign(dy), end: p, length: Math.max(Math.abs(dx), Math.abs(dy)) };
        const key = `${arm.dx},${arm.dy}`;
        if ((arms.get(key)?.length ?? 0) < arm.length) arms.set(key, arm);
    }
    return arms.size <= 2 ? [...arms.values()] : null;
}

export type { Station, StationLabel, TransferBar };
