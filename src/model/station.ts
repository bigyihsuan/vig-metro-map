import { v4 as uuidv4 } from "uuid";
import type { Bullet, BulletAppearance } from "./bullet";
import type { Point } from "./point";

/** Which side of a label's text sits at its point, horizontally. */
type LabelHorizontalAlign = "left" | "center" | "right";
/** Which line of a label's text sits at its point, vertically. */
type LabelVerticalAlign = "top" | "middle" | "bottom";

/**
 * Where a label's text sits against its point. Horizontally, every line
 * starts at the point (left), is centered on it (center) or ends at it
 * (right). Vertically, the first line (top), the middle of the block of lines
 * (middle) or the last line (bottom) is centered on the point.
 */
type LabelAlign = { horizontal: LabelHorizontalAlign; vertical: LabelVerticalAlign };

/** The alignment of a label that does not give one: centered both ways. */
export const DEFAULT_LABEL_ALIGN: LabelAlign = { horizontal: "center", vertical: "middle" };

/**
 * A station's name and where it is drawn. The name may contain line breaks;
 * `align` says how the text sits against the point, `DEFAULT_LABEL_ALIGN`
 * (centered both ways) if omitted.
 */
type StationLabel = { name: string; point: Point; align?: LabelAlign };

type Station = {
    /** Stable unique ID (UUID v4), for referring to the station across edits. */
    id: string;
    label: StationLabel;
    /** The station's bullets, each with `station` set to this station's ID. */
    bullets: Bullet[];
};

/**
 * A station owning the given bullets, each given the station's ID as its
 * `station`, and a new UUID v4 unless it already has an ID. The station's ID
 * is a new UUID v4 unless one is given.
 */
export function createStation(
    label: StationLabel,
    bullets: (BulletAppearance & { id?: string })[],
    id: string = uuidv4(),
): Station {
    if (!isValidStationName(label.name)) {
        throw new Error(`Station name must not be blank, got "${label.name}"`);
    }
    if (bullets.length < 1) {
        throw new Error(`Station bullet list must have at least 1 bullet, got none`);
    }
    return {
        id,
        label,
        bullets: bullets.map((b) => ({ ...b, id: b.id ?? uuidv4(), station: id })),
    };
}

/** A station name must have some visible text. */
export function isValidStationName(name: string): boolean {
    return name.trim() !== "";
}

/**
 * A transfer bar, from one bullet's cell to another's. A thick bar joins
 * bullets in neighboring cells; a thin one spans a gap of empty cells.
 */
type TransferBar = { from: Point; to: Point; thin: boolean };

/** A bar between two bullets, before it is split at gaps. */
type Segment = { from: Point; to: Point };

/**
 * The transfer bars joining a station's bullets.
 *
 * Finds an anchor bullet from which every other bullet lies along at most two
 * straight arms (horizontal, vertical or 45 degrees), the arms either opposite
 * or at right angles. A line of bullets gets one bar end to end. An L gets one
 * bar along each arm, from its corner.
 *
 * Each bar is then split where neighboring bullets along it have empty cells
 * between them: each such gap gets a thin bar, and each run of bullets in
 * neighboring cells keeps one thick bar.
 *
 * A station whose bullets fit no line or L falls back to one thick bar from the
 * top-left-most bullet to the bottom-right-most bullet. A single bullet has no bars.
 */
export function stationTransferBars(station: Station): TransferBar[] {
    const points = station.bullets.map((b) => b.point);
    const bars = lineOrLBars(points);
    if (bars) return bars.flatMap((bar) => splitAtGaps(bar, points));
    const byPosition = [...points].sort((a, b) => a.y - b.y || a.x - b.x);
    return [{ from: byPosition[0], to: byPosition[byPosition.length - 1], thin: false }];
}

/** Steps from one cell to another along a horizontal, vertical or 45-degree line. */
function cellDistance(a: Point, b: Point): number {
    return Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
}

/**
 * Splits a bar along a straight line at the bullets on it: neighboring
 * bullets more than one cell apart get a thin bar, and runs of bullets one
 * cell apart are merged into one thick bar.
 */
function splitAtGaps({ from, to }: Segment, points: Point[]): TransferBar[] {
    const length = cellDistance(from, to);
    const onBar = points
        .filter((p) => {
            const collinear = (p.x - from.x) * (to.y - from.y) === (p.y - from.y) * (to.x - from.x);
            return collinear && cellDistance(from, p) + cellDistance(p, to) === length;
        })
        .sort((a, b) => cellDistance(from, a) - cellDistance(from, b));

    const result: TransferBar[] = [];
    for (let i = 1; i < onBar.length; i++) {
        const thin = cellDistance(onBar[i - 1], onBar[i]) > 1;
        const last = result[result.length - 1];
        if (last && last.thin === thin) last.to = onBar[i];
        else result.push({ from: onBar[i - 1], to: onBar[i], thin });
    }
    return result;
}

/**
 * Whether bullets in these cells make a valid station: a single bullet, a
 * line, or an L, each arm horizontal, vertical or at 45 degrees.
 */
export function isValidStationLayout(points: Point[]): boolean {
    return lineOrLBars(points) !== null;
}

/**
 * Whether a bullet may be added at `p` to a station with bullets at `points`:
 * it keeps the station a line or an L. It need not be next to them.
 */
export function canAddStationBullet(points: Point[], p: Point): boolean {
    return isValidStationLayout([...points, p]);
}

/**
 * The station's root bullet: the corner of an L, or otherwise the
 * top-left-most bullet (the topmost, leftmost of those on the top row).
 */
export function stationRoot(station: Station): Bullet {
    const bars = lineOrLBars(station.bullets.map((b) => b.point));
    // An L's two bars both start at its corner.
    const corner = bars?.length === 2 ? bars[0].from : undefined;
    const atCorner = corner && station.bullets.find((b) => b.point.x === corner.x && b.point.y === corner.y);
    if (atCorner) return atCorner;
    return station.bullets.reduce((best, b) =>
        b.point.y < best.point.y || (b.point.y === best.point.y && b.point.x < best.point.x) ? b : best,
    );
}

/** The bars of a single bullet, a line or an L; null for any other shape. */
function lineOrLBars(points: Point[]): Segment[] | null {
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
    return null;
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

export type { LabelAlign, LabelHorizontalAlign, LabelVerticalAlign, Station, StationLabel, TransferBar };
