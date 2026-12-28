import { BulletShape, isValidSymbol, type Bullet } from "./bullet";
import { MAP_DOCUMENT_VERSION, type MapDocument } from "./document";
import { DEFAULT_LAYER, DEFAULT_LINE_STYLE, type Line, type LineStyle } from "./line";
import { STRAIGHT, type LineShape } from "./linePath";
import type { Point } from "./point";
import type { Service } from "./service";
import { isValidStationName, type LabelAlign, type Station, type StationLabel } from "./station";

/**
 * The oldest schema version that can still be opened. Version 10 only added
 * 45-degree turns, version 11 the layers of lines, which are on the default
 * layer if they have none, version 12 the big bullets of services, which have
 * none if they do not say, and version 13 the styles of lines and services, which
 * are solid if they do not say, so documents of version 9 are valid as they are.
 */
const OLDEST_VERSION = 9;

/** Why some text is not a map document. The message is fit to show to the user. */
export class DocumentParseError extends Error {
    override name = "DocumentParseError";
}

/** The document as the text of a JSON file, indented so that it can be read and edited by hand. */
export function serializeDocument(doc: MapDocument): string {
    return JSON.stringify(doc, null, 4) + "\n";
}

/**
 * The document in the text of a JSON file. Throws a `DocumentParseError` that
 * says where the problem is if the text is not JSON, is of another schema
 * version, lacks something or has a value of the wrong kind, repeats an ID or a
 * service's symbol, or has a line to a missing bullet. Properties that are not
 * part of a document are dropped.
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

    const doc: MapDocument = {
        version: MAP_DOCUMENT_VERSION,
        stations: list(root.stations, "stations", parseStation),
        lines: list(root.lines, "lines", parseLine),
        services: list(root.services, "services", parseService),
    };

    const bullets = doc.stations.flatMap((s) => s.bullets);
    requireUnique(doc.stations, "stations", "id");
    requireUnique(bullets, "bullets", "id");
    requireUnique(doc.lines, "lines", "id");
    requireUnique(doc.services, "services", "symbol");

    const bulletIds = new Set(bullets.map((b) => b.id));
    for (const [i, line] of doc.lines.entries()) {
        for (const end of ["from", "to"] as const) {
            if (!bulletIds.has(line[end])) fail(`lines[${i}].${end}`, "must be the ID of a bullet in the document");
        }
        if (line.from === line.to) fail(`lines[${i}]`, "must join two different bullets");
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
    return label.align === undefined
        ? { name, point }
        : { name, point, align: parseAlign(label.align, `${path}.align`) };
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
        shape: oneOf(bullet.shape, `${path}.shape`, Object.values(BulletShape)),
        symbol: parseSymbol(bullet.symbol, `${path}.symbol`),
        color: parseColor(bullet.color, `${path}.color`),
    };
}

function parseLine(value: unknown, path: string): Line {
    const line = record(value, path);
    return {
        id: nonEmptyString(line.id, `${path}.id`),
        color: parseColor(line.color, `${path}.color`),
        from: nonEmptyString(line.from, `${path}.from`),
        to: nonEmptyString(line.to, `${path}.to`),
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
    const kind = oneOf<LineShape["kind"]>(shape.kind, `${path}.kind`, ["straight", "turn", "turn45"]);
    if (kind === "straight") return STRAIGHT;
    if (kind === "turn45") return { kind, first: oneOf(shape.first, `${path}.first`, ["straight", "diagonal"]) };
    return { kind, first: oneOf(shape.first, `${path}.first`, ["horizontal", "vertical"]) };
}

function parseService(value: unknown, path: string): Service {
    const service = record(value, path);
    const symbol = parseSymbol(service.symbol, `${path}.symbol`);
    const color = parseColor(service.color, `${path}.color`);
    const bigBullets =
        service.bigBullets === undefined ? [] : list(service.bigBullets, `${path}.bigBullets`, parsePoint);
    const lineStyle = parseLineStyle(service.lineStyle, `${path}.lineStyle`);
    return service.name === undefined
        ? { symbol, color, bigBullets, lineStyle }
        : { symbol, color, name: string(service.name, `${path}.name`), bigBullets, lineStyle };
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
