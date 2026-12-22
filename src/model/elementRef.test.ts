import { describe, expect, it } from "vitest";
import { createBullet } from "./bullet";
import { createMapDocument } from "./document";
import {
    decodeElementRef,
    elementExists,
    encodeElementRef,
    getBullet,
    getStation,
    renameStation,
    replaceBullet,
    type ElementRef,
} from "./elementRef";
import { createStation } from "./station";

const free = createBullet({ x: 5, y: 5 }, "S");
const a = createBullet({ x: 0, y: 0 }, "A");
const c = createBullet({ x: 1, y: 0 }, "C");
const doc = createMapDocument([free], [createStation({ name: "Fulton St", point: { x: 0, y: 1 } }, [a, c])]);

describe("encodeElementRef", () => {
    it("round-trips through decodeElementRef", () => {
        const refs: ElementRef[] = [
            { kind: "bullet", index: 0 },
            { kind: "stationBullet", station: 0, bullet: 1 },
            { kind: "stationLabel", station: 0 },
        ];
        for (const ref of refs) expect(decodeElementRef(encodeElementRef(ref))).toEqual(ref);
    });

    it("decodes junk as null", () => {
        expect(decodeElementRef("not json")).toBeNull();
        expect(decodeElementRef("42")).toBeNull();
    });
});

describe("getBullet and getStation", () => {
    it("find free and station bullets", () => {
        expect(getBullet(doc, { kind: "bullet", index: 0 })).toBe(free);
        expect(getBullet(doc, { kind: "stationBullet", station: 0, bullet: 1 })).toBe(c);
        expect(getStation(doc, { kind: "stationLabel", station: 0 })).toBe(doc.stations[0]);
    });

    it("report missing elements", () => {
        expect(elementExists(doc, { kind: "bullet", index: 1 })).toBe(false);
        expect(elementExists(doc, { kind: "stationBullet", station: 0, bullet: 2 })).toBe(false);
        expect(elementExists(doc, { kind: "stationLabel", station: 1 })).toBe(false);
        expect(elementExists(doc, { kind: "stationLabel", station: 0 })).toBe(true);
    });
});

describe("replaceBullet", () => {
    it("replaces a free bullet", () => {
        const next = { ...free, symbol: "T" };
        expect(replaceBullet(doc, { kind: "bullet", index: 0 }, next).bullets).toEqual([next]);
    });

    it("replaces a station bullet and leaves the rest", () => {
        const next = { ...c, symbol: "E" };
        const out = replaceBullet(doc, { kind: "stationBullet", station: 0, bullet: 1 }, next);
        expect(out.stations[0].bullets).toEqual([a, next]);
        expect(out.bullets).toBe(doc.bullets);
    });

    it("leaves the document alone for a missing bullet", () => {
        expect(replaceBullet(doc, { kind: "bullet", index: 3 }, free)).toBe(doc);
    });
});

describe("renameStation", () => {
    it("changes only the name", () => {
        const out = renameStation(doc, 0, "Broadway\nNassau");
        expect(out.stations[0].label).toEqual({ name: "Broadway\nNassau", point: { x: 0, y: 1 } });
        expect(out.stations[0].bullets).toBe(doc.stations[0].bullets);
    });
});
