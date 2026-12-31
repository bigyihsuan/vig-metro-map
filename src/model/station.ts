import { v4 as uuidv4 } from "uuid";
import type { Bullet, BulletAppearance } from "./bullet";
import type { Diagonal } from "./linePath";
import { distance, type Axis, type Point, type Position } from "./point";

/** Which side of a label's text lines up with its cell, horizontally. */
type LabelHorizontalAlign = "left" | "center" | "right";
/** Which line of a label's text sits at its point, vertically. */
type LabelVerticalAlign = "top" | "middle" | "bottom";

/**
 * Where a label's text sits against the cell centered on its point.
 * Horizontally, every line starts at the cell's left edge (left), is centered
 * on the point (center) or ends at the cell's right edge (right). Vertically,
 * the first line (top), the middle of the block of lines (middle) or the last
 * line (bottom) is centered on the point.
 */
type LabelAlign = { horizontal: LabelHorizontalAlign; vertical: LabelVerticalAlign };

/** The alignment of a label that does not give one: centered both ways. */
export const DEFAULT_LABEL_ALIGN: LabelAlign = { horizontal: "center", vertical: "middle" };

/**
 * A station's name and where it is drawn. The name may contain line breaks;
 * `align` says how the text sits against the point, `DEFAULT_LABEL_ALIGN`
 * (centered both ways) if omitted. A `hidden` label is left off the map, but
 * keeps its place: tools that manipulate stations show it as a ghost.
 */
type StationLabel = { name: string; point: Point; align?: LabelAlign; hidden?: boolean };

export function createStationLabel(name: string, point: Point, align?: LabelAlign): StationLabel {
    return { name, point, align };
}

type Station = {
    /** Stable unique ID (UUID v4), for referring to the station across edits. */
    id: string;
    label: StationLabel;
    /**
     * The cell the station is fixed to the grid by. It is one of the station's
     * slots, on its line or one of the arms of its L, but need not hold a
     * bullet: a local stop beside an express track can be anchored to the
     * express track. The other slots are placed from it (see `slotPosition`).
     */
    anchor: Point;
    /** The station's bullets, each with `station` set to this station's ID. */
    bullets: Bullet[];
};

/**
 * A station owning the given bullets, each given the station's ID as its
 * `station`, and a new UUID v4 unless it already has an ID. The station's ID
 * is a new UUID v4 unless one is given. It is anchored at its first bullet
 * unless an anchor is given.
 */
export function createStation(
    label: StationLabel,
    bullets: (BulletAppearance & { id?: string })[],
    id: string = uuidv4(),
    anchor?: Point,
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
        anchor: anchor ?? bullets[0].point,
        bullets: bullets.map((b) => ({ ...b, id: b.id ?? uuidv4(), station: id })),
    };
}

/** A station name must have some visible text. */
export function isValidStationName(name: string): boolean {
    return name.trim() !== "";
}

/** The parts of a station that say where its slots are on the map. */
type StationLayout = { anchor: Point; bullets: readonly { point: Point }[] };

/**
 * How far apart a station's slots are drawn, relative to their grid
 * coordinates. Cells along a diagonal are sqrt(2) cells apart, so the slots of
 * a diagonal line or L are pulled in to be one cell apart, as they are in a
 * horizontal or vertical one. (An L's arms are at right angles, so either both are
 * diagonal or neither is.)
 */
function slotScale(station: StationLayout): number {
    return isDiagonalStation(station) ? Math.SQRT1_2 : 1;
}

/** Whether a station's line, or the arms of its L, are at 45 degrees, counting its anchor as part of it. */
export function isDiagonalStation({ anchor, bullets }: StationLayout): boolean {
    const bar = lineOrLBars([...bullets.map((b) => b.point), anchor])?.[0];
    return bar !== undefined && bar.from.x !== bar.to.x && bar.from.y !== bar.to.y;
}

/**
 * Which way a station's slots run at one of them: along its line, or its arm of
 * an L, counting the station's anchor as part of it. Null where that is
 * neither or both: in a diagonal station, at the corner of an L, or in a lone slot.
 */
export function slotAxis(station: StationLayout, slot: Point): Axis | null {
    if (isDiagonalStation(station)) return null;
    const others = [...station.bullets.map((b) => b.point), station.anchor].filter(
        (p) => p.x !== slot.x || p.y !== slot.y,
    );
    const inRow = others.some((p) => p.y === slot.y);
    const inColumn = others.some((p) => p.x === slot.x);
    if (inRow === inColumn) return null;
    return inRow ? "horizontal" : "vertical";
}

/**
 * Which diagonal a station's slots run along at one of them, as `slotAxis` does
 * for a horizontal or vertical station. Null in a station that is not diagonal, and at the corner of an L.
 */
export function slotDiagonal(station: StationLayout, slot: Point): Diagonal | null {
    if (!isDiagonalStation(station)) return null;
    const others = [...station.bullets.map((b) => b.point), station.anchor]
        .map((p) => ({ x: p.x - slot.x, y: p.y - slot.y }))
        .filter((p) => p.x !== 0 || p.y !== 0);
    const falls = others.some((p) => p.x === p.y);
    const rises = others.some((p) => p.x === -p.y);
    if (falls === rises) return null;
    return falls ? "falling" : "rising";
}

/** Where a slot of a station is on the map. The anchor's slot is always on its cell. */
export function slotPosition(station: StationLayout, slot: Point): Position {
    const { anchor } = station;
    const scale = slotScale(station);
    return { x: anchor.x + (slot.x - anchor.x) * scale, y: anchor.y + (slot.y - anchor.y) * scale };
}

/** Where each of a station's bullets is on the map, in the order of its bullets. */
export function bulletPositions(station: StationLayout): Position[] {
    return station.bullets.map((b) => slotPosition(station, b.point));
}

/** How far from the pointer a slot may be to be picked: as far as a cell's corner is from its center. */
const SLOT_REACH = Math.SQRT1_2 + 1e-6;

/**
 * The slot nearest to `target` on the map, or null if none is within reach.
 *
 * `origin` is a slot whose position is known. `place` gives the position a slot
 * would have if it were used, or null if it may not be: whether the slots
 * are diagonal can depend on which one is used.
 */
export function nearestSlot(
    origin: { slot: Point; position: Position },
    target: Position,
    place: (slot: Point) => Position | null,
): Point | null {
    const dx = target.x - origin.position.x;
    const dy = target.y - origin.position.y;
    const [ux, uy] = [dx * Math.SQRT2, dy * Math.SQRT2];
    const offsets = [
        // The nearest slot of a horizontal or vertical station...
        [Math.round(dx), Math.round(dy)],
        // ...and those around the target in a diagonal one.
        [Math.floor(ux), Math.floor(uy)],
        [Math.ceil(ux), Math.floor(uy)],
        [Math.floor(ux), Math.ceil(uy)],
        [Math.ceil(ux), Math.ceil(uy)],
    ];
    let best: Point | null = null;
    let bestDistance = SLOT_REACH;
    for (const [ox, oy] of offsets) {
        const slot = { x: origin.slot.x + ox, y: origin.slot.y + oy };
        const position = place(slot);
        if (!position) continue;
        const d = distance(position, target);
        if (d < bestDistance) {
            best = slot;
            bestDistance = d;
        }
    }
    return best;
}

/**
 * A transfer bar, from one bullet's position on the map to another's. A thick
 * bar joins bullets in neighboring slots; a thin one spans a gap of empty slots.
 */
type TransferBar = { from: Position; to: Position; thin: boolean };

/** A bar between two bullets' slots, before it is split at gaps. */
type Segment = { from: Point; to: Point };

/** A bar between two bullets' slots, after it is split at gaps. */
type SlotBar = Segment & { thin: boolean };

/**
 * The transfer bars joining a station's bullets.
 *
 * Finds an anchor bullet from which every other bullet lies along at most two
 * straight arms (horizontal, vertical or 45 degrees), the arms either opposite
 * or at right angles. A line of bullets gets one bar end to end. An L gets one
 * bar along each arm, from its corner.
 *
 * Each bar is then split where neighboring bullets along it have empty slots
 * between them: each such gap gets a thin bar, and each run of bullets in
 * neighboring slots keeps one thick bar.
 *
 * A station whose bullets fit no line or L falls back to one thick bar from the
 * top-left-most bullet to the bottom-right-most bullet. A single bullet has no bars.
 */
export function stationTransferBars(station: Station): TransferBar[] {
    return slotBars(station.bullets.map((b) => b.point)).map(({ from, to, thin }) => ({
        from: slotPosition(station, from),
        to: slotPosition(station, to),
        thin,
    }));
}

function slotBars(points: Point[]): SlotBar[] {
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
function splitAtGaps({ from, to }: Segment, points: Point[]): SlotBar[] {
    const length = cellDistance(from, to);
    const onBar = points
        .filter((p) => {
            const collinear = (p.x - from.x) * (to.y - from.y) === (p.y - from.y) * (to.x - from.x);
            return collinear && cellDistance(from, p) + cellDistance(p, to) === length;
        })
        .sort((a, b) => cellDistance(from, a) - cellDistance(from, b));

    const result: SlotBar[] = [];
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
 * Whether bullets in these slots make a valid station with its anchor at
 * `anchor`: they make a single, a line or an L, and the anchor is on that line
 * or L, though it may be in a gap or past an end. A single bullet may be on
 * any horizontal, vertical or 45-degree line from the anchor.
 */
export function isValidStation(anchor: Point, points: Point[]): boolean {
    const bars = lineOrLBars(points);
    if (!bars) return false;
    if (points.some((p) => p.x === anchor.x && p.y === anchor.y)) return true;
    const withAnchor = lineOrLBars([...points, anchor]);
    return withAnchor !== null && (points.length < 2 || withAnchor.length === bars.length);
}

/**
 * Whether a bullet may be added in the slot `p` to a station: it keeps the
 * station a line or an L that its anchor is on. It need not be next to
 * another bullet.
 */
export function canAddStationBullet(station: StationLayout, p: Point): boolean {
    return isValidStation(station.anchor, [...station.bullets.map((b) => b.point), p]);
}

/** The bars of a single bullet, a line or an L; null for any other shape. */
function lineOrLBars(points: Point[]): Segment[] | null {
    if (points.length < 2) return [];

    for (const anchor of points) {
        const arms = armsFrom(anchor, points);
        if (!arms) continue;
        // Every point is the same slot, such as a lone bullet on its anchor.
        if (arms.length === 0) return [];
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

export type { LabelAlign, LabelHorizontalAlign, LabelVerticalAlign, Station, StationLabel, StationLayout, TransferBar };
