import type { GridCoordinate } from "../util/grid";

export type BulletStyle = "regular" | "express" | "limited" | "bus-replacement";
export type TileKind = "land-white" | "land-tan" | "water" | "beach" | "park" | "border";

export interface MapBullet {
    id: string;
    coordinate: GridCoordinate;
    letter: string;
    style: BulletStyle;
    lineId?: string;
}

export interface MapStation {
    id: string;
    name: string;
    bullets: MapBullet[];
}

export interface MapLine {
    id: string;
    color: string;
    kind: "subway" | "other-rail";
    points: GridCoordinate[];
}

export interface MapTransfer {
    id: string;
    kind: "intra" | "line" | "blob" | "dotted";
    stationIds: string[];
}

export interface MapTile {
    coordinate: GridCoordinate;
    kind: TileKind;
}

export interface MapDocument {
    version: 1;
    metadata: { name: string };
    stations: MapStation[];
    lines: MapLine[];
    transfers: MapTransfer[];
    tiles: MapTile[];
}

export const initialMapDocument: MapDocument = {
    version: 1,
    metadata: { name: "NYC Subway Map" },
    stations: [
        {
            id: "station-penn",
            name: "34 St-Penn Station",
            bullets: [
                { id: "bullet-penn-a", style: "regular", coordinate: { x: 2, y: 0 }, letter: "A" },
                { id: "bullet-penn-c", style: "regular", coordinate: { x: 3, y: 0 }, letter: "C" },
                { id: "bullet-penn-e", style: "regular", coordinate: { x: 4, y: 0 }, letter: "E" },
            ],
        },
        {
            id: "station-queensbridge",
            name: "21 St-Queensbridge",
            bullets: [{ id: "bullet-queensbridge-m", style: "regular", coordinate: { x: 4, y: 3 }, letter: "M" }],
        },
        {
            id: "station-court-square-23",
            name: "Court Sq-23 St",
            bullets: [
                { id: "bullet-court-square-23-f", style: "regular", coordinate: { x: 5, y: 5 }, letter: "F" },
                { id: "bullet-court-square-23-e", style: "regular", coordinate: { x: 5, y: 6 }, letter: "E" },
            ],
        },
        {
            id: "station-court-square",
            name: "Court Sq",
            bullets: [{ id: "bullet-court-square-g", style: "regular", coordinate: { x: 5, y: 8 }, letter: "G" }],
        },
    ],
    lines: [],
    transfers: [],
    tiles: [],
};

const bulletStyles = new Set<BulletStyle>(["regular", "express", "limited", "bus-replacement"]);
const tileKinds = new Set<TileKind>(["land-white", "land-tan", "water", "beach", "park", "border"]);
const transferKinds = new Set<MapTransfer["kind"]>(["intra", "line", "blob", "dotted"]);

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null;
}

function isCoordinate(value: unknown): value is GridCoordinate {
    return (
        isRecord(value) &&
        Number.isInteger(value.x) &&
        Number.isInteger(value.y)
    );
}

function requireString(value: unknown, description: string): asserts value is string {
    if (typeof value !== "string") {
        throw new TypeError(`${description} must be a string.`);
    }
}

function requireId(value: unknown, description: string): asserts value is string {
    requireString(value, `${description} id`);
    if (value.length === 0) {
        throw new TypeError(`${description} id cannot be empty.`);
    }
}

export function serializeMapDocument(document: MapDocument): string {
    return JSON.stringify(document, null, 2);
}

export function deserializeMapDocument(serialized: string): MapDocument {
    const value: unknown = JSON.parse(serialized);

    if (!isRecord(value) || value.version !== 1 || !isRecord(value.metadata)) {
        throw new TypeError("The file is not a supported map document (expected version 1).");
    }
    requireString(value.metadata.name, "Map name");
    if (!Array.isArray(value.stations) || !Array.isArray(value.lines) || !Array.isArray(value.transfers) || !Array.isArray(value.tiles)) {
        throw new TypeError("Map document stations, lines, transfers, and tiles must be arrays.");
    }

    const ids = new Set<string>();
    const stationIds = new Set<string>();
    const lineIds = new Set<string>();
    const bulletLineIds: string[] = [];
    const addId = (id: unknown, description: string): string => {
        requireId(id, description);
        if (ids.has(id)) {
            throw new TypeError(`Duplicate ${description.toLowerCase()} id "${id}".`);
        }
        ids.add(id);
        return id;
    };

    for (const station of value.stations) {
        if (!isRecord(station)) throw new TypeError("Every station must be an object.");
        stationIds.add(addId(station.id, "Station"));
        requireString(station.name, "Station name");
        if (!Array.isArray(station.bullets)) throw new TypeError("Station bullets must be an array.");
        if (station.bullets.length === 0) throw new TypeError("Stations must contain at least one bullet.");
        for (const bullet of station.bullets) {
            if (!isRecord(bullet)) throw new TypeError("Every bullet must be an object.");
            addId(bullet.id, "Bullet");
            if (!isCoordinate(bullet.coordinate)) throw new TypeError("Bullet coordinates must be integers.");
            requireString(bullet.letter, "Bullet letter");
            if (bullet.letter.length === 0) throw new TypeError("Bullet letter cannot be empty.");
            if (typeof bullet.style !== "string" || !bulletStyles.has(bullet.style as BulletStyle)) {
                throw new TypeError(`Unsupported bullet style "${String(bullet.style)}".`);
            }
            if (bullet.lineId !== undefined) {
                requireString(bullet.lineId, "Bullet lineId");
                bulletLineIds.push(bullet.lineId);
            }
        }
    }
    for (const line of value.lines) {
        if (!isRecord(line)) throw new TypeError("Every line must be an object.");
        lineIds.add(addId(line.id, "Line"));
        requireString(line.color, "Line color");
        if (!/^#[0-9a-f]{6}$/i.test(line.color)) throw new TypeError("Line colors must be six-digit hexadecimal values.");
        if (line.kind !== "subway" && line.kind !== "other-rail") throw new TypeError("Unsupported line kind.");
        if (!Array.isArray(line.points) || line.points.length < 2 || !line.points.every(isCoordinate)) {
            throw new TypeError("Lines need at least two integer grid coordinates.");
        }
    }
    for (const transfer of value.transfers) {
        if (!isRecord(transfer)) throw new TypeError("Every transfer must be an object.");
        addId(transfer.id, "Transfer");
        if (typeof transfer.kind !== "string" || !transferKinds.has(transfer.kind as MapTransfer["kind"])) {
            throw new TypeError("Unsupported transfer kind.");
        }
        if (!Array.isArray(transfer.stationIds) || !transfer.stationIds.every((id) => typeof id === "string")) {
            throw new TypeError("Transfer stationIds must be an array of strings.");
        }
        if (transfer.stationIds.length < (transfer.kind === "intra" ? 1 : 2)) {
            throw new TypeError("Transfers must reference one intra-station or two inter-station stations.");
        }
        for (const stationId of transfer.stationIds) {
            if (!stationIds.has(stationId)) throw new TypeError(`Transfer references unknown station "${stationId}".`);
        }
    }
    const tileCoordinates = new Set<string>();
    for (const tile of value.tiles) {
        if (!isRecord(tile) || !isCoordinate(tile.coordinate)) throw new TypeError("Every tile needs integer grid coordinates.");
        if (typeof tile.kind !== "string" || !tileKinds.has(tile.kind as TileKind)) {
            throw new TypeError(`Unsupported tile kind "${String(tile.kind)}".`);
        }
        const key = `${tile.coordinate.x},${tile.coordinate.y}`;
        if (tileCoordinates.has(key)) throw new TypeError(`Duplicate tile at grid coordinate ${key}.`);
        tileCoordinates.add(key);
    }
    for (const lineId of bulletLineIds) {
        if (!lineIds.has(lineId)) throw new TypeError(`Bullet references unknown line "${lineId}".`);
    }

    return value as unknown as MapDocument;
}

export function addStationAt(
    document: MapDocument,
    coordinate: GridCoordinate,
    name: string,
    letter: string,
    id: () => string,
): MapDocument {
    return {
        ...document,
        stations: [
            ...document.stations,
            {
                id: id(),
                name,
                bullets: [{ id: id(), coordinate, letter, style: "regular" }],
            },
        ],
    };
}

export function addServiceAt(
    document: MapDocument,
    coordinate: GridCoordinate,
    letter: string,
    id: () => string,
): MapDocument {
    const station = document.stations
        .map((item) => ({
            item,
            distance: Math.min(
                ...item.bullets.map((bullet) =>
                    Math.abs(bullet.coordinate.x - coordinate.x) + Math.abs(bullet.coordinate.y - coordinate.y),
                ),
            ),
        }))
        .filter(({ distance }) => distance <= 1)
        .toSorted((a, b) => a.distance - b.distance)[0]?.item;
    if (!station) {
        return addStationAt(document, coordinate, "", letter, id);
    }

    const occupied = document.stations.flatMap((item) => item.bullets).some((bullet) =>
        bullet.coordinate.x === coordinate.x && bullet.coordinate.y === coordinate.y,
    );
    const placement = occupied
        ? (() => {
              let x = coordinate.x + 1;
              while (
                  document.stations.flatMap((item) => item.bullets).some((bullet) =>
                      bullet.coordinate.x === x && bullet.coordinate.y === coordinate.y,
                  )
              ) x += 1;
              return { x, y: coordinate.y };
          })()
        : coordinate;

    return {
        ...document,
        stations: document.stations.map((item) =>
            item.id === station.id
                ? {
                      ...item,
                      bullets: [
                          ...item.bullets,
                          { id: id(), coordinate: placement, letter, style: "regular" },
                      ],
                  }
                : item,
        ),
    };
}

export function removeAt(document: MapDocument, coordinate: GridCoordinate): MapDocument {
    const atCoordinate = (point: GridCoordinate) => point.x === coordinate.x && point.y === coordinate.y;
    const lines = document.lines.filter((line) => !line.points.some(atCoordinate));
    const removedLineIds = new Set(document.lines.filter((line) => line.points.some(atCoordinate)).map((line) => line.id));
    const stations = document.stations
        .map((station) => ({
            ...station,
            bullets: station.bullets
                .filter((bullet) => !atCoordinate(bullet.coordinate))
                .map((bullet) => {
                    if (!bullet.lineId || !removedLineIds.has(bullet.lineId)) return bullet;
                    const withoutLine = { ...bullet };
                    delete withoutLine.lineId;
                    return withoutLine;
                }),
        }))
        .filter((station) => station.bullets.length > 0);
    const stationIds = new Set(stations.map((station) => station.id));

    return {
        ...document,
        stations,
        lines,
        transfers: document.transfers.filter((transfer) => transfer.stationIds.every((stationId) => stationIds.has(stationId))),
        tiles: document.tiles.filter((tile) => !atCoordinate(tile.coordinate)),
    };
}
