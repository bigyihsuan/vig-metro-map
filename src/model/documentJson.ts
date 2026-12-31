import { v4 as uuidv4 } from "uuid";
import { BulletShape, isValidSymbol, type Bullet } from "./bullet";
import { MAP_DOCUMENT_VERSION, type MapDocument } from "./document";
import { DEFAULT_LAYER, DEFAULT_LINE_STYLE, type Line, type LineStyle } from "./line";
import { HEADINGS, isDiagonal, STRAIGHT, type LineShape } from "./linePath";
import type { Point } from "./point";
import type { Service } from "./service";
import { isValidStationName, type LabelAlign, type Station, type StationLabel } from "./station";
import { MAX_BEND, type Transfer, type TransferKind } from "./transfer";

/**
 * The oldest schema version that can still be opened. Version 10 only added
 * 45-degree turns, version 11 the layers of lines, which are on the default
 * layer if they have none, version 12 the big bullets of services, which have
 * none if they do not say, version 13 the styles of lines and services, which
 * are solid if they do not say, version 14 the IDs of services and the services
 * of lines, version 15 the bullet shapes of services, which are circles if they
 * do not say, version 16 the transfers between stations, of which there are none if there is
 * no list, version 17 dotted transfers, version 18 blob ones, version 19
 * hidden station labels, which are shown if they do not say, version 20
 * 90-degree turns with diagonal legs, and version 21 135-degree turns. Services without an ID get a new one, and lines that do not say belong to
 * the service whose symbol both their bullets have, as they did before, so documents
 * of version 9 are valid as they are.
 */
const OLDEST_VERSION = 9;

/** Why some text is not a map document. The message is fit to show to the user. */
export class DocumentParseError extends Error {
    override name = "DocumentParseError";
}

/** The document as the text of a JSON file. */
export function serializeDocument(doc: MapDocument): string {
    return JSON.stringify(doc) + "\n";
}

/**
 * The document in the text of a JSON file. Throws a `DocumentParseError` that
 * says where the problem is if the text is not JSON, is of another schema
 * version, lacks something or has a value of the wrong kind, repeats an ID, or
 * has a line to a missing bullet or of a missing service, or a transfer that does
 * not join different stations. Properties that are
 * not part of a document are dropped.
 */
export function parseDocument(text: string): MapDocument {
    let json: unknown;
    try {
        json = JSON.parse(text);
    } catch {
        throw new DocumentParseError("The file is not valid JSON.");
    }

    const root = record(json, "The document");
    // Checked first, as documents of other versions may differ in anything else.
    const { version } = root;
    if (typeof version !== "number") throw new DocumentParseError("The document has no version number.");
    if (!Number.isInteger(version) || version < OLDEST_VERSION || version > MAP_DOCUMENT_VERSION) {
        throw new DocumentParseError(
            `The document has version ${version}, but only versions ${OLDEST_VERSION} to ${MAP_DOCUMENT_VERSION} can be opened.`,
        );
    }

    const stations = list(root.stations, "stations", parseStation);
    const services = list(root.services, "services", parseService);
    const bullets = stations.flatMap((s) => s.bullets);
    const symbols = new Map(bullets.map((b) => [b.id, b.symbol]));
    /** The service of a line that does not say, by the symbol of its bullets. */
    const serviceBetween = (from: string, to: string): string | null => {
        const symbol = symbols.get(from);
        if (symbol !== symbols.get(to)) return null;
        return services.find((s) => s.symbol === symbol)?.id ?? null;
    };
    const lines = list(root.lines, "lines", (value, path) => parseLine(value, path, serviceBetween));
    const transfers = root.transfers === undefined ? [] : list(root.transfers, "transfers", parseTransfer);
    const doc: MapDocument = { version: MAP_DOCUMENT_VERSION, stations, lines, services, transfers };

    requireUnique(doc.stations, "stations", "id");
    requireUnique(bullets, "bullets", "id");
    requireUnique(doc.lines, "lines", "id");
    requireUnique(doc.services, "services", "id");
    requireUnique(doc.transfers, "transfers", "id");

    const serviceIds = new Set(services.map((s) => s.id));
    for (const [i, line] of doc.lines.entries()) {
        for (const end of ["from", "to"] as const) {
            if (!symbols.has(line[end])) fail(`lines[${i}].${end}`, "must be the ID of a bullet in the document");
        }
        if (line.from === line.to) fail(`lines[${i}]`, "must join two different bullets");
        if (line.service !== null && !serviceIds.has(line.service)) {
            fail(`lines[${i}].service`, "must be null or the ID of a service in the document");
        }
    }

    const owners = new Map(bullets.map((b) => [b.id, b.station]));
    const stationIds = new Set(stations.map((s) => s.id));
    /** The stations that are in a blob so far. */
    const inBlobs = new Set<string>();
    for (const [i, transfer] of doc.transfers.entries()) {
        if (transfer.kind === "blob") {
            const path = `transfers[${i}].stations`;
            if (transfer.stations.length < 2) fail(path, "must be two or more stations");
            for (const [j, id] of transfer.stations.entries()) {
                if (!stationIds.has(id)) fail(`${path}[${j}]`, "must be the ID of a station in the document");
                if (inBlobs.has(id)) fail(`${path}[${j}]`, "must be a station that is not in a blob already");
                inBlobs.add(id);
            }
            continue;
        }
        const path = `transfers[${i}].bullets`;
        for (const [j, id] of transfer.bullets.entries()) {
            if (!owners.has(id)) fail(`${path}[${j}]`, "must be the ID of a bullet in the document");
        }
        const joined = new Set(transfer.bullets.map((id) => owners.get(id)));
        if (joined.size < 2 || joined.size < transfer.bullets.length) {
            fail(path, "must be two or more bullets, each of a different station");
        }
        if (transfer.kind === "dotted" && transfer.bullets.length > 2) {
            fail(path, "must be exactly two bullets for a dotted transfer");
        }
    }
    return doc;
}

function parseStation(value: unknown, path: string): Station {
    const station = record(value, path);
    const id = nonEmptyString(station.id, `${path}.id`);
    const bullets = list(station.bullets, `${path}.bullets`, parseBullet);
    if (bullets.length === 0) fail(`${path}.bullets`, "must have at least one bullet");
    for (const [i, bullet] of bullets.entries()) {
        if (bullet.station !== id) fail(`${path}.bullets[${i}].station`, "must be the ID of the station it is in");
    }
    return {
        id,
        label: parseLabel(station.label, `${path}.label`),
        anchor: parsePoint(station.anchor, `${path}.anchor`),
        bullets,
    };
}

function parseLabel(value: unknown, path: string): StationLabel {
    const label = record(value, path);
    const name = string(label.name, `${path}.name`);
    if (!isValidStationName(name)) fail(`${path}.name`, "must not be blank");
    const point = parsePoint(label.point, `${path}.point`);
    const { hidden } = label;
    if (hidden !== undefined && typeof hidden !== "boolean") fail(`${path}.hidden`, "must be true or false");
    return {
        name,
        point,
        ...(label.align !== undefined && { align: parseAlign(label.align, `${path}.align`) }),
        ...(hidden && { hidden }),
    };
}

function parseAlign(value: unknown, path: string): LabelAlign {
    const align = record(value, path);
    return {
        horizontal: oneOf(align.horizontal, `${path}.horizontal`, ["left", "center", "right"]),
        vertical: oneOf(align.vertical, `${path}.vertical`, ["top", "middle", "bottom"]),
    };
}

function parseBullet(value: unknown, path: string): Bullet {
    const bullet = record(value, path);
    return {
        id: nonEmptyString(bullet.id, `${path}.id`),
        station: nonEmptyString(bullet.station, `${path}.station`),
        point: parsePoint(bullet.point, `${path}.point`),
        shape: parseBulletShape(bullet.shape, `${path}.shape`),
        symbol: parseSymbol(bullet.symbol, `${path}.symbol`),
        color: parseColor(bullet.color, `${path}.color`),
    };
}

function parseBulletShape(value: unknown, path: string): BulletShape {
    return oneOf(value, path, Object.values(BulletShape));
}

/** `serviceBetween` gives the service of a line that does not say, from the IDs of its bullets. */
function parseLine(value: unknown, path: string, serviceBetween: (from: string, to: string) => string | null): Line {
    const line = record(value, path);
    const from = nonEmptyString(line.from, `${path}.from`);
    const to = nonEmptyString(line.to, `${path}.to`);
    const service =
        line.service === undefined
            ? serviceBetween(from, to)
            : line.service === null
              ? null
              : nonEmptyString(line.service, `${path}.service`);
    return {
        id: nonEmptyString(line.id, `${path}.id`),
        service,
        color: parseColor(line.color, `${path}.color`),
        from,
        to,
        shape: parseShape(line.shape, `${path}.shape`),
        layer: line.layer === undefined ? DEFAULT_LAYER : integer(line.layer, `${path}.layer`),
        lineStyle: parseLineStyle(line.lineStyle, `${path}.lineStyle`),
    };
}

function parseLineStyle(value: unknown, path: string): LineStyle {
    return value === undefined ? DEFAULT_LINE_STYLE : oneOf<LineStyle>(value, path, ["solid", "striped"]);
}

function parseShape(value: unknown, path: string): LineShape {
    const shape = record(value, path);
    const kind = oneOf<LineShape["kind"]>(shape.kind, `${path}.kind`, ["straight", "turn", "turn45", "turn135"]);
    if (kind === "straight") return STRAIGHT;
    if (kind === "turn45") return { kind, first: oneOf(shape.first, `${path}.first`, ["straight", "diagonal"]) };
    const first = oneOf(shape.first, `${path}.first`, HEADINGS);
    if (kind === "turn") return { kind, first };
    const last = oneOf(shape.last, `${path}.last`, HEADINGS);
    if (isDiagonal(first) === isDiagonal(last)) fail(path, "must have one diagonal leg and one that is not");
    return { kind, first, last };
}

function parseService(value: unknown, path: string): Service {
    const service = record(value, path);
    const id = service.id === undefined ? uuidv4() : nonEmptyString(service.id, `${path}.id`);
    const symbol = parseSymbol(service.symbol, `${path}.symbol`);
    const color = parseColor(service.color, `${path}.color`);
    const bigBullets =
        service.bigBullets === undefined ? [] : list(service.bigBullets, `${path}.bigBullets`, parsePoint);
    const lineStyle = parseLineStyle(service.lineStyle, `${path}.lineStyle`);
    const bulletShape =
        service.bulletShape === undefined
            ? BulletShape.CIRCLE
            : parseBulletShape(service.bulletShape, `${path}.bulletShape`);
    return service.name === undefined
        ? { id, symbol, color, bigBullets, lineStyle, bulletShape }
        : { id, symbol, color, name: string(service.name, `${path}.name`), bigBullets, lineStyle, bulletShape };
}

function parseTransfer(value: unknown, path: string): Transfer {
    const transfer = record(value, path);
    const id = nonEmptyString(transfer.id, `${path}.id`);
    const kind = oneOf<TransferKind>(transfer.kind, `${path}.kind`, ["thin", "dotted", "blob"]);
    if (kind === "blob") {
        return { id, kind, stations: list(transfer.stations, `${path}.stations`, nonEmptyString) };
    }
    const bullets = list(transfer.bullets, `${path}.bullets`, nonEmptyString);
    if (kind === "dotted") {
        const bend = integer(transfer.bend, `${path}.bend`);
        if (Math.abs(bend) > MAX_BEND) fail(`${path}.bend`, `must be from -${MAX_BEND} to ${MAX_BEND}`);
        return { id, kind, bullets, bend };
    }
    const trunk = record(transfer.trunk, `${path}.trunk`);
    return {
        id,
        kind,
        bullets,
        trunk: {
            axis: oneOf(trunk.axis, `${path}.trunk.axis`, ["horizontal", "vertical"]),
            offset: integer(trunk.offset, `${path}.trunk.offset`),
        },
    };
}

function parsePoint(value: unknown, path: string): Point {
    const point = record(value, path);
    return { x: integer(point.x, `${path}.x`), y: integer(point.y, `${path}.y`) };
}

function parseSymbol(value: unknown, path: string): string {
    const symbol = string(value, path);
    if (!isValidSymbol(symbol)) fail(path, "must be at most two characters");
    return symbol;
}

function parseColor(value: unknown, path: string): string {
    const color = string(value, path);
    if (!/^#[0-9a-f]{6}$/i.test(color)) fail(path, 'must be a color such as "#007ec5"');
    return color;
}

function fail(path: string, problem: string): never {
    throw new DocumentParseError(`${path} ${problem}.`);
}

function record(value: unknown, path: string): Record<string, unknown> {
    if (typeof value !== "object" || value === null || Array.isArray(value)) fail(path, "must be an object");
    return value as Record<string, unknown>;
}

function list<T>(value: unknown, path: string, parseItem: (item: unknown, path: string) => T): T[] {
    if (!Array.isArray(value)) fail(path, "must be a list");
    return value.map((item, i) => parseItem(item, `${path}[${i}]`));
}

function string(value: unknown, path: string): string {
    if (typeof value !== "string") fail(path, "must be text");
    return value;
}

function nonEmptyString(value: unknown, path: string): string {
    const text = string(value, path);
    if (text === "") fail(path, "must not be empty");
    return text;
}

function integer(value: unknown, path: string): number {
    if (typeof value !== "number" || !Number.isInteger(value)) fail(path, "must be a whole number");
    return value;
}

function oneOf<T extends string>(value: unknown, path: string, options: readonly T[]): T {
    const option = options.find((o) => o === value);
    if (option === undefined) fail(path, `must be one of: ${options.join(", ")}`);
    return option;
}

function requireUnique<K extends string>(items: readonly Record<K, string>[], what: string, key: K): void {
    const seen = new Set<string>();
    for (const { [key]: value } of items) {
        if (seen.has(value)) throw new DocumentParseError(`Two ${what} have the same ${key}, "${value}".`);
        seen.add(value);
    }
}
