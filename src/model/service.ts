import { Color } from "../constants/colors";
import { CELL_PX, U_PX } from "../constants/units";
import { isValidSymbol, type Bullet } from "./bullet";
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
 * A mapping of a symbol to its line color. The symbol identifies the service,
 * so no two services in a document share one.
 */
type Service = {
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
};

/** Points at one big bullet, by its service's symbol and the cell it is on. Editor state, not map content. */
type BigBulletRef = { service: string; point: Point };

export type { BigBulletRef, Service };

export function createService(
    symbol: string,
    color: string,
    name: string = "",
    lineStyle: LineStyle = DEFAULT_LINE_STYLE,
): Service {
    return { symbol, color, name, bigBullets: [], lineStyle };
}

/** The service with this symbol, or undefined if there is none. */
export function getService(doc: MapDocument, symbol: string): Service | undefined {
    return doc.services.find((s) => s.symbol === symbol);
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

/** The document with a service added after the others. Unchanged if another one has its symbol. */
export function addService(doc: MapDocument, service: Service): MapDocument {
    return getService(doc, service.symbol) ? doc : { ...doc, services: [...doc.services, service] };
}

/** Whether the service with symbol `symbol` may have its symbol changed to `next`: no other service has it. */
export function canChangeSymbol(doc: MapDocument, symbol: string, next: string): boolean {
    return isValidSymbol(next) && (next === symbol || !getService(doc, next));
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
 * The document with a big bullet of the service with this symbol on a cell.
 * Unchanged if there is no such service, or if the big bullet may not go there.
 */
export function addBigBullet(doc: MapDocument, symbol: string, cell: Point): MapDocument {
    const i = doc.services.findIndex((s) => s.symbol === symbol);
    if (i === -1 || !canPlaceBigBullet(doc, cell)) return doc;
    const service = doc.services[i];
    return { ...doc, services: doc.services.with(i, { ...service, bigBullets: [...service.bigBullets, cell] }) };
}

/** The big bullet that covers a position on the map, or undefined if there is none. */
export function bigBulletAt(doc: MapDocument, p: Position): BigBulletRef | undefined {
    for (const service of doc.services) {
        const point = service.bigBullets.find((q) => distance(p, q) <= BIG_BULLET_DISTANCE / 2);
        if (point) return { service: service.symbol, point };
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
    const i = doc.services.findIndex((s) => s.symbol === ref.service);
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
    const i = doc.services.findIndex((s) => s.symbol === ref.service);
    if (i === -1) return doc;
    const service = doc.services[i];
    const bigBullets = service.bigBullets.filter((point) => !isSameBigBullet(ref, { service: ref.service, point }));
    if (bigBullets.length === service.bigBullets.length) return doc;
    return { ...doc, services: doc.services.with(i, { ...service, bigBullets }) };
}

/**
 * The document with the service whose symbol is `symbol` replaced by `next`,
 * and the map changed to match: a new color or line style goes to the service's lines, and a
 * new symbol to its bullets, which then divide any lines of that symbol they are on.
 * Unchanged if there is no such service, or if another one has the new symbol.
 */
export function editService(doc: MapDocument, symbol: string, next: Service): MapDocument {
    const i = doc.services.findIndex((s) => s.symbol === symbol);
    if (i === -1 || !canChangeSymbol(doc, symbol, next.symbol)) return doc;

    const { color, lineStyle } = doc.services[i];
    const lines = serviceLines(doc, symbol);
    let out: MapDocument = { ...doc, services: doc.services.with(i, next) };
    if (next.color !== color) out = changeLines(out, lines, { color: next.color });
    if (next.lineStyle !== lineStyle) out = changeLines(out, lines, { lineStyle: next.lineStyle });
    if (next.symbol === symbol) return out;

    return relabelBullets(out, serviceBullets(doc, symbol), next.symbol);
}

/**
 * The document without the service with this symbol, its lines and its big
 * bullets. The bullets of stations stay, with no symbol. Unchanged if there is no such service.
 */
export function deleteService(doc: MapDocument, symbol: string): MapDocument {
    if (!getService(doc, symbol)) return doc;
    const deleted = new Set(serviceLines(doc, symbol));
    const lines = doc.lines.filter((line) => !deleted.has(line));
    const services = doc.services.filter((s) => s.symbol !== symbol);
    return relabelBullets({ ...doc, lines, services }, serviceBullets(doc, symbol), "");
}

/**
 * The document with a line of a service drawn between the bullets with these
 * IDs. They and every bullet its straight parts pass exactly through the center of take
 * the service's symbol, so `addLine` divides the line at each of them.
 * Parts of the way whose bullets a line already joins keep it, in the service's color and line style and the new shape.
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
    const line = { ...createLine(from, to, shape, service.lineStyle), color: service.color };
    const drawn = addLine(relabelBullets(doc, bulletsOnWay(doc, fromId, toId, shape), service.symbol), line);
    return restyleAlong(drawn, line);
}

/**
 * The bullets of the service with this symbol. A blank bullet may just not have
 * its symbol yet, so a service with no symbol has only those that its lines join.
 */
export function serviceBullets(doc: MapDocument, symbol: string): Bullet[] {
    const joined = new Set(serviceLines(doc, symbol).flatMap((line) => [line.from, line.to]));
    return doc.stations
        .flatMap((s) => s.bullets)
        .filter((b) => b.symbol === symbol && (symbol !== "" || joined.has(b.id)));
}

/** The lines of the service with this symbol: those whose bullets both have it. */
function serviceLines(doc: MapDocument, symbol: string): Line[] {
    const ids = new Set(doc.stations.flatMap((s) => s.bullets.filter((b) => b.symbol === symbol).map((b) => b.id)));
    return doc.lines.filter((line) => ids.has(line.from) && ids.has(line.to));
}

/** The document with these bullets given a symbol, dividing the lines they are then on. */
function relabelBullets(doc: MapDocument, bullets: readonly Bullet[], symbol: string): MapDocument {
    const changed = bullets.filter((b) => b.symbol !== symbol);
    const relabeled = changed.reduce((d, bullet) => replaceBullet(d, { ...bullet, symbol }), doc);
    return splitLines(relabeled, new Set(changed.map((b) => b.station)));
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
