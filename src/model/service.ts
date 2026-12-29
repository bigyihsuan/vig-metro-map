import { v4 as uuidv4 } from "uuid";
import { Color } from "../constants/colors";
import { CELL_PX, U_PX } from "../constants/units";
import { BulletShape, createBulletAppearance, type Bullet, type BulletAppearance } from "./bullet";
import type { MapDocument } from "./document";
import { getBullet, replaceBullet } from "./elementRef";
import {
    addLine,
    bulletsOnWay,
    createLine,
    DEFAULT_LINE_STYLE,
    restyleAlong,
    splitLines,
    type Line,
    type LineStyle,
} from "./line";
import { STRAIGHT, type LineShape } from "./linePath";
import { distance, type Point, type Position } from "./point";
import { bulletPositions } from "./station";

/**
 * A service: the symbol, color and style that its lines are drawn with. Its ID
 * identifies it, so services may share a symbol, such as a local and an express.
 */
type Service = {
    /** Stable unique ID (UUID v4), for referring to the service across edits. */
    id: string;
    /**
     * Symbol of the bullet of this service.
     */
    symbol: string;
    /**
     * Hex code of the service's color.
     */
    color: string;
    /**
     * The full name of the service. Optional.
     */
    name?: string;
    /**
     * The cells that the service's big bullets are centered on. They are
     * drawn in the service's symbol and color, and belong to no station.
     */
    bigBullets: Point[];
    /**
     * The style that the service's lines are drawn in. Changing it changes all of
     * them, but a line may be given another style of its own afterwards.
     */
    lineStyle: LineStyle;
    /**
     * The shape of the service's bullets, big ones included. Changing it changes
     * all of them, but a station's bullet may be given another shape of its own afterwards.
     */
    bulletShape: BulletShape;
};

/** Points at one big bullet, by its service's ID and the cell it is on. Editor state, not map content. */
type BigBulletRef = { service: string; point: Point };

export type { BigBulletRef, Service };

/** A service with no big bullets, and a new UUID v4. */
export function createService(
    symbol: string,
    color: string,
    name: string = "",
    lineStyle: LineStyle = DEFAULT_LINE_STYLE,
    bulletShape: BulletShape = BulletShape.CIRCLE,
): Service {
    return { id: uuidv4(), symbol, color, name, bigBullets: [], lineStyle, bulletShape };
}

/** A bullet in the service's symbol, color and shape, such as a big bullet or the service's icon. */
export function serviceAppearance(service: Service, point: Point = { x: 0, y: 0 }): BulletAppearance {
    return createBulletAppearance(point, service.symbol, { color: service.color, shape: service.bulletShape });
}

/** The service with this ID, or undefined if there is none. */
export function getService(doc: MapDocument, id: string): Service | undefined {
    return doc.services.find((s) => s.id === id);
}

/** Symbols offered to new services, in order: one character, then two. */
const SYMBOL_CHARACTERS = [..."123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ"];
const NEW_SYMBOLS: readonly string[] = [
    ...SYMBOL_CHARACTERS,
    ...SYMBOL_CHARACTERS.flatMap((a) => SYMBOL_CHARACTERS.map((b) => a + b)),
];

/**
 * A new black service, not yet in the document. Its symbol is one that no
 * service or bullet has, so that giving it another symbol only changes bullets
 * it was drawn on.
 */
export function createNewService(doc: MapDocument): Service {
    const used = new Set([...doc.services, ...doc.stations.flatMap((s) => s.bullets)].map(({ symbol }) => symbol));
    const symbol = NEW_SYMBOLS.find((s) => !used.has(s));
    if (symbol === undefined) throw new Error("No symbol is left for a new service");
    return createService(symbol, Color.BLACK);
}

/** The document with a service added after the others. Unchanged if it is already there. */
export function addService(doc: MapDocument, service: Service): MapDocument {
    return getService(doc, service.id) ? doc : { ...doc, services: [...doc.services, service] };
}

export function serviceTooltip(service: Service): string {
    return service.name || service.symbol || "Blank service";
}

/** Diameter of a big bullet, in units of `u`, the diameter of a station's bullet. */
export const BIG_BULLET_DIAMETER = 2.125;

const U_IN_CELLS = U_PX / CELL_PX;
/** A big bullet overlaps another one closer than this, in cells. */
const BIG_BULLET_DISTANCE = BIG_BULLET_DIAMETER * U_IN_CELLS;
/** A big bullet overlaps a station's bullet closer than this, in cells. */
const BIG_BULLET_TO_BULLET_DISTANCE = ((BIG_BULLET_DIAMETER + 1) / 2) * U_IN_CELLS;

/** Whether a big bullet may be placed on this cell: it would not overlap a station's bullet or another big bullet. */
export function canPlaceBigBullet(doc: MapDocument, cell: Point): boolean {
    return (
        doc.services.every((s) => s.bigBullets.every((p) => distance(p, cell) >= BIG_BULLET_DISTANCE)) &&
        doc.stations.every((s) => bulletPositions(s).every((p) => distance(p, cell) >= BIG_BULLET_TO_BULLET_DISTANCE))
    );
}

/**
 * The document with a big bullet of the service with this ID on a cell.
 * Unchanged if there is no such service, or if the big bullet may not go there.
 */
export function addBigBullet(doc: MapDocument, id: string, cell: Point): MapDocument {
    const i = doc.services.findIndex((s) => s.id === id);
    if (i === -1 || !canPlaceBigBullet(doc, cell)) return doc;
    const service = doc.services[i];
    return { ...doc, services: doc.services.with(i, { ...service, bigBullets: [...service.bigBullets, cell] }) };
}

/** The big bullet that covers a position on the map, or undefined if there is none. */
export function bigBulletAt(doc: MapDocument, p: Position): BigBulletRef | undefined {
    for (const service of doc.services) {
        const point = service.bigBullets.find((q) => distance(p, q) <= BIG_BULLET_DISTANCE / 2);
        if (point) return { service: service.id, point };
    }
    return undefined;
}

export function isSameBigBullet(a: BigBulletRef, b: BigBulletRef): boolean {
    return a.service === b.service && a.point.x === b.point.x && a.point.y === b.point.y;
}

/**
 * The document with a big bullet moved to a cell, or null if it may not go
 * there (see `canPlaceBigBullet`) or is not in the document. Moving it to where
 * it already is changes nothing and is allowed.
 */
export function moveBigBullet(doc: MapDocument, ref: BigBulletRef, to: Point): MapDocument | null {
    const i = doc.services.findIndex((s) => s.id === ref.service);
    if (i === -1) return null;
    const service = doc.services[i];
    const j = service.bigBullets.findIndex((p) => isSameBigBullet(ref, { service: ref.service, point: p }));
    if (j === -1) return null;
    if (to.x === ref.point.x && to.y === ref.point.y) return doc;

    const withBigBullets = (bigBullets: Point[]): MapDocument => ({
        ...doc,
        services: doc.services.with(i, { ...service, bigBullets }),
    });
    // It does not block itself.
    if (!canPlaceBigBullet(withBigBullets(service.bigBullets.toSpliced(j, 1)), to)) return null;
    return withBigBullets(service.bigBullets.with(j, to));
}

/** The document without a big bullet. Unchanged if it is not in the document. */
export function deleteBigBullet(doc: MapDocument, ref: BigBulletRef): MapDocument {
    const i = doc.services.findIndex((s) => s.id === ref.service);
    if (i === -1) return doc;
    const service = doc.services[i];
    const bigBullets = service.bigBullets.filter((point) => !isSameBigBullet(ref, { service: ref.service, point }));
    if (bigBullets.length === service.bigBullets.length) return doc;
    return { ...doc, services: doc.services.with(i, { ...service, bigBullets }) };
}

/**
 * The document with the service of the same ID replaced by `next`, and the map
 * changed to match: a new color or line style goes to the service's lines, and a
 * new symbol or bullet shape to its bullets. Bullets with a new symbol then divide
 * any lines of that symbol they are on.
 * Unchanged if there is no such service.
 */
export function editService(doc: MapDocument, next: Service): MapDocument {
    const i = doc.services.findIndex((s) => s.id === next.id);
    if (i === -1) return doc;

    const service = doc.services[i];
    const lines = serviceLines(doc, service.id);
    let out: MapDocument = { ...doc, services: doc.services.with(i, next) };
    if (next.color !== service.color) out = changeLines(out, lines, { color: next.color });
    if (next.lineStyle !== service.lineStyle) out = changeLines(out, lines, { lineStyle: next.lineStyle });

    const bullets = serviceBullets(doc, service);
    if (next.bulletShape !== service.bulletShape) out = reshapeBullets(out, bullets, next.bulletShape);
    if (next.symbol !== service.symbol) out = relabelBullets(out, bullets, next.symbol);
    return out;
}

/**
 * The document without the service with this ID, its lines and its big bullets.
 * The bullets of stations stay, but some lose their symbol (see
 * `bulletsBlankedWith`). Unchanged if there is no such service.
 */
export function deleteService(doc: MapDocument, id: string): MapDocument {
    const service = getService(doc, id);
    if (!service) return doc;
    const lines = doc.lines.filter((line) => line.service !== id);
    const services = doc.services.filter((s) => s !== service);
    return relabelBullets({ ...doc, lines, services }, bulletsBlankedWith(doc, service), "");
}

/**
 * The document with a line of a service drawn between the bullets with these
 * IDs. They and every bullet its straight parts pass exactly through the center of take
 * the service's symbol, so `addLine` divides the line at each of them. Those that
 * were not the service's bullets yet also take its bullet shape.
 * Parts of the way whose bullets a line already joins keep it, but it becomes the service's, in its color and line style and the new shape.
 * Unchanged if the service already runs that way, or if the bullets are missing or the same.
 */
export function drawServiceLine(
    doc: MapDocument,
    service: Service,
    fromId: string,
    toId: string,
    shape: LineShape = STRAIGHT,
): MapDocument {
    const from = getBullet(doc, { kind: "bullet", id: fromId });
    const to = getBullet(doc, { kind: "bullet", id: toId });
    if (!from || !to || from === to) return doc;
    const line = { ...createLine(from, to, shape, service.lineStyle), service: service.id, color: service.color };
    const bullets = bulletsOnWay(doc, fromId, toId, shape);
    const own = new Set(serviceBullets(doc, service).map((b) => b.id));
    const joining = bullets.filter((b) => !own.has(b.id));
    const reshaped = reshapeBullets(doc, joining, service.bulletShape);
    return restyleAlong(addLine(relabelBullets(reshaped, bullets, service.symbol), line), line);
}

/**
 * The bullets of a service: those with its symbol that its lines join, and the
 * loose ones with its symbol, unless they could as well be another service's
 * with the same symbol. A blank bullet may just not have its symbol yet, so a
 * service with no symbol has no loose ones.
 */
function serviceBullets(doc: MapDocument, { id, symbol }: Service): Bullet[] {
    const joined = lineBullets(serviceLines(doc, id));
    const ownsLoose = symbol !== "" && !doc.services.some((s) => s.id !== id && s.symbol === symbol);
    return doc.stations.flatMap((s) => s.bullets).filter((b) => b.symbol === symbol && (ownsLoose || joined.has(b.id)));
}

/**
 * The bullets that lose their symbol when a service is deleted: its own, less
 * those that lines of another service with the same symbol also join.
 */
export function bulletsBlankedWith(doc: MapDocument, service: Service): Bullet[] {
    if (service.symbol === "") return [];
    const namesakes = doc.services.filter((s) => s.id !== service.id && s.symbol === service.symbol);
    const kept = lineBullets(namesakes.flatMap((s) => serviceLines(doc, s.id)));
    return serviceBullets(doc, service).filter((b) => !kept.has(b.id));
}

/** The lines of the service with this ID. */
function serviceLines(doc: MapDocument, id: string): Line[] {
    return doc.lines.filter((line) => line.service === id);
}

/** The IDs of the bullets that these lines join. */
function lineBullets(lines: readonly Line[]): Set<string> {
    return new Set(lines.flatMap((line) => [line.from, line.to]));
}

/** The document with these bullets given a symbol, dividing the lines they are then on. */
function relabelBullets(doc: MapDocument, bullets: readonly Bullet[], symbol: string): MapDocument {
    const changed = bullets.filter((b) => b.symbol !== symbol);
    return splitLines(changeBullets(doc, changed, { symbol }), new Set(changed.map((b) => b.station)));
}

/** The document with these bullets given a shape. */
function reshapeBullets(doc: MapDocument, bullets: readonly Bullet[], shape: BulletShape): MapDocument {
    const changed = bullets.filter((b) => b.shape !== shape);
    return changeBullets(doc, changed, { shape });
}

/** The document with the bullets with the IDs of these given a symbol or a shape. What else they are in the document is kept. */
function changeBullets(
    doc: MapDocument,
    bullets: readonly Bullet[],
    change: Partial<Pick<Bullet, "symbol" | "shape">>,
): MapDocument {
    return bullets.reduce((d, { id }) => {
        const bullet = getBullet(d, { kind: "bullet", id });
        return bullet ? replaceBullet(d, { ...bullet, ...change }) : d;
    }, doc);
}

/** The document with these lines given a color or a style. */
function changeLines(
    doc: MapDocument,
    lines: readonly Line[],
    change: Partial<Pick<Line, "color" | "lineStyle">>,
): MapDocument {
    if (lines.length === 0) return doc;
    const ids = new Set(lines.map((line) => line.id));
    return { ...doc, lines: doc.lines.map((line) => (ids.has(line.id) ? { ...line, ...change } : line)) };
}
