import { describe, expect, it } from "vitest";
import { createBulletAppearance } from "./bullet";
import { createMapDocument, MAP_DOCUMENT_VERSION } from "./document";
import { DocumentParseError, parseDocument, serializeDocument } from "./documentJson";
import { createLine } from "./line";
import { createService } from "./service";
import { createStation, createStationLabel } from "./station";
import { createDottedTransfer, createTransfer } from "./transfer";

const a = createStation(
    createStationLabel("One\nTwo", { x: -2, y: 0 }, { horizontal: "right", vertical: "top" }),
    [createBulletAppearance({ x: 0, y: 0 }, "A"), createBulletAppearance({ x: 1, y: 1 }, "", { shape: "diamond" })],
    undefined,
    { x: 2, y: 2 },
);
const b = createStation(createStationLabel("Three", { x: 9, y: 5 }), [
    createBulletAppearance({ x: 8, y: 5 }, "A", { color: "#007ec5" }),
]);
const A = createService("A", "#007ec5", "8 Av");
const map = createMapDocument(
    [a, b],
    [
        { ...createLine(a.bullets[0], b.bullets[0], { kind: "turn", first: "vertical" }), service: A.id },
        { ...createLine(a.bullets[1], b.bullets[0]), layer: -2, lineStyle: "striped" },
        createLine(b.bullets[0], a.bullets[0], { kind: "turn45", first: "diagonal" }),
        createLine(a.bullets[1], b.bullets[0], { kind: "turn", first: "rising" }),
        createLine(a.bullets[1], b.bullets[0], { kind: "turn135", first: "rising", last: "vertical" }),
    ],
    [
        { ...A, bigBullets: [{ x: -4, y: 0 }], lineStyle: "striped", bulletShape: "diamond" },
        { id: "c", symbol: "C", color: "#007EC5", bigBullets: [], lineStyle: "solid", bulletShape: "circle" },
    ],
    [
        createTransfer(a.bullets[0].id, b.bullets[0].id, { axis: "horizontal", offset: -2 }),
        createDottedTransfer(a.bullets[1].id, b.bullets[0].id, -45),
        { id: "blob", kind: "blob", stations: [a.id, b.id] },
    ],
);

/** The map's JSON with the value at a path replaced, or removed if it is undefined. */
function withValue(path: (string | number)[], value: unknown): string {
    type Json = { [key: string | number]: Json };
    const json = JSON.parse(serializeDocument(map)) as Json;
    const parent: Record<string | number, unknown> = path.slice(0, -1).reduce((at, key) => at[key], json);
    parent[path[path.length - 1]] = value;
    return JSON.stringify(json);
}

describe("parseDocument", () => {
    it("gives back the document that was serialized", () => {
        expect(parseDocument(serializeDocument(map))).toEqual(map);
        expect(parseDocument(serializeDocument(createMapDocument()))).toEqual(createMapDocument());
    });

    it("drops properties that are not part of a document", () => {
        expect(parseDocument(withValue(["stations", 0, "extra"], 1))).toEqual(map);
    });

    it("rejects text that is not a JSON object", () => {
        for (const text of ["", "{", "null", "[]", "9"]) {
            expect(() => parseDocument(text)).toThrow(DocumentParseError);
        }
    });

    it("rejects other versions before looking at the rest", () => {
        expect(() => parseDocument(`{"version": 8}`)).toThrow("has version 8");
        expect(() => parseDocument(`{"version": ${MAP_DOCUMENT_VERSION + 1}}`)).toThrow("has version");
        expect(() => parseDocument("{}")).toThrow("has no version number");
    });

    it("opens version 9 as the current version", () => {
        expect(parseDocument(withValue(["version"], 9))).toEqual(map);
    });

    it("rejects a 135-degree turn whose legs are both diagonal", () => {
        expect(() => parseDocument(withValue(["lines", 4, "shape", "last"], "falling"))).toThrow("lines[4].shape");
    });

    it("puts lines without a layer, as before version 11, on the default one", () => {
        const { lines } = parseDocument(withValue(["lines", 1, "layer"], undefined));
        expect(lines[1]).toEqual({ ...map.lines[1], layer: 0 });
    });

    it("gives services without big bullets, as before version 12, an empty list of them", () => {
        const { services } = parseDocument(withValue(["services", 0, "bigBullets"], undefined));
        expect(services[0]).toEqual({ ...map.services[0], bigBullets: [] });
    });

    it("makes lines and services without a style, as before version 13, solid", () => {
        const { lines } = parseDocument(withValue(["lines", 1, "lineStyle"], undefined));
        expect(lines[1]).toEqual({ ...map.lines[1], lineStyle: "solid" });
        const { services } = parseDocument(withValue(["services", 0, "lineStyle"], undefined));
        expect(services[0]).toEqual({ ...map.services[0], lineStyle: "solid" });
    });

    it("gives services without a bullet shape, as before version 15, circles", () => {
        const { services } = parseDocument(withValue(["services", 0, "bulletShape"], undefined));
        expect(services[0]).toEqual({ ...map.services[0], bulletShape: "circle" });
    });

    it("gives services without an ID, as before version 14, a new one", () => {
        const { services } = parseDocument(withValue(["services", 1, "id"], undefined));
        expect(services[1]).toEqual({ ...map.services[1], id: expect.stringMatching(/^[0-9a-f-]{36}$/) as string });
    });

    it("puts lines without a service, as before version 14, in the one whose symbol both bullets have", () => {
        // Both ends of the first line are A, but the second one's differ.
        for (const [i, service] of [A.id, null].entries()) {
            const { lines } = parseDocument(withValue(["lines", i, "service"], undefined));
            expect(lines[i]).toEqual({ ...map.lines[i], service });
        }
    });

    it("gives documents without transfers, as before version 16, none", () => {
        expect(parseDocument(withValue(["transfers"], undefined))).toEqual({ ...map, transfers: [] });
    });

    it("keeps labels hidden, and rejects a value that is not a boolean", () => {
        const parsed = parseDocument(withValue(["stations", 0, "label", "hidden"], true));
        expect(parsed.stations.map((s) => s.label.hidden)).toEqual([true, undefined]);
        expect(parseDocument(serializeDocument(parsed))).toEqual(parsed);
        expect(() => parseDocument(withValue(["stations", 0, "label", "hidden"], "yes"))).toThrow(DocumentParseError);
    });

    it("leaves lines that say they have no service without one", () => {
        expect(parseDocument(withValue(["lines", 0, "service"], null)).lines[0].service).toBeNull();
    });

    it("allows services to share a symbol", () => {
        const { services } = parseDocument(withValue(["services", 1, "symbol"], "A"));
        expect(services.map((s) => s.symbol)).toEqual(["A", "A"]);
    });

    it.each<[(string | number)[], unknown, string]>([
        [["lines"], undefined, "lines must be a list"],
        [["stations", 1, "bullets"], [], "stations[1].bullets must have at least one bullet"],
        [["stations", 0, "anchor", "x"], 0.5, "stations[0].anchor.x must be a whole number"],
        [["stations", 0, "label", "name"], " ", "stations[0].label.name must not be blank"],
        [["stations", 0, "label", "align", "vertical"], "left", "stations[0].label.align.vertical must be one of"],
        [["stations", 0, "bullets", 1, "station"], b.id, "stations[0].bullets[1].station must be"],
        [["stations", 0, "bullets", 0, "symbol"], "ABC", "stations[0].bullets[0].symbol must be"],
        [["stations", 0, "bullets", 0, "color"], "blue", "stations[0].bullets[0].color must be a color"],
        [["stations", 0, "bullets", 1, "id"], a.bullets[0].id, "Two bullets have the same id"],
        [["lines", 0, "shape", "kind"], "curl", "lines[0].shape.kind must be one of"],
        [["lines", 0, "shape", "first"], undefined, "lines[0].shape.first must be one of"],
        [["lines", 0, "shape", "first"], "diagonal", "lines[0].shape.first must be one of"],
        [["lines", 2, "shape", "first"], "horizontal", "lines[2].shape.first must be one of"],
        [["lines", 0, "layer"], 0.5, "lines[0].layer must be a whole number"],
        [["lines", 0, "lineStyle"], "dotted", "lines[0].lineStyle must be one of"],
        [["services", 0, "lineStyle"], null, "services[0].lineStyle must be one of"],
        [["services", 0, "bulletShape"], "square", "services[0].bulletShape must be one of"],
        [["lines", 1, "to"], "missing", "lines[1].to must be the ID of a bullet"],
        [["lines", 1, "to"], a.bullets[1].id, "lines[1] must join two different bullets"],
        [["services", 0, "bigBullets"], {}, "services[0].bigBullets must be a list"],
        [["services", 0, "bigBullets", 0, "x"], 0.5, "services[0].bigBullets[0].x must be a whole number"],
        [["services", 1, "id"], A.id, "Two services have the same id"],
        [["lines", 0, "service"], "missing", "lines[0].service must be null or the ID of a service"],
        [["transfers", 0, "kind"], "thick", "transfers[0].kind must be one of"],
        [["transfers", 2, "stations"], [a.id], "transfers[2].stations must be two or more"],
        [["transfers", 2, "stations", 1], "missing", "transfers[2].stations[1] must be the ID of a station"],
        [["transfers", 2, "stations", 1], a.id, "transfers[2].stations[1] must be a station that is not in a blob"],
        [["transfers", 1, "bend"], undefined, "transfers[1].bend must be a whole number"],
        [["transfers", 1, "bend"], 91, "transfers[1].bend must be from -90 to 90"],
        [["transfers", 0, "trunk", "axis"], "diagonal", "transfers[0].trunk.axis must be one of"],
        [["transfers", 0, "trunk", "offset"], 0.5, "transfers[0].trunk.offset must be a whole number"],
        [["transfers", 0, "bullets", 1], "missing", "transfers[0].bullets[1] must be the ID of a bullet"],
        [["transfers", 0, "bullets"], [a.bullets[0].id], "transfers[0].bullets must be two or more"],
        [["transfers", 0, "bullets", 1], a.bullets[1].id, "transfers[0].bullets must be two or more"],
    ])("rejects %j being %j", (path, value, message) => {
        expect(() => parseDocument(withValue(path, value))).toThrow(message);
    });
});
