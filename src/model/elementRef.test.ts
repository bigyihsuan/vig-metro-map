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
const fulton = createStation({ name: "Fulton St", point: { x: 0, y: 1 } }, [a, c]);
const doc = createMapDocument([free], [fulton]);

describe("encodeElementRef", () => {
    it("round-trips through decodeElementRef", () => {
        const refs: ElementRef[] = [
            { kind: "bullet", id: free.id },
            { kind: "stationLabel", station: fulton.id },
        ];
        for (const ref of refs) expect(decodeElementRef(encodeElementRef(ref))).toEqual(ref);
    });

    it("decodes junk as null", () => {
        expect(decodeElementRef("not json")).toBeNull();
        expect(decodeElementRef("42")).toBeNull();
    });
});

describe("getBullet and getStation", () => {
    it("find free and station bullets by ID", () => {
        expect(getBullet(doc, { kind: "bullet", id: free.id })).toBe(free);
        expect(getBullet(doc, { kind: "bullet", id: c.id })).toBe(c);
        expect(getStation(doc, { kind: "stationLabel", station: fulton.id })).toBe(fulton);
    });

    it("keep finding an element after others are removed", () => {
        const fewer = { ...doc, bullets: [], stations: [{ ...fulton, bullets: [c] }] };
        expect(getBullet(fewer, { kind: "bullet", id: c.id })).toBe(c);
    });

    it("report missing elements", () => {
        expect(elementExists(doc, { kind: "bullet", id: "missing" })).toBe(false);
        expect(elementExists(doc, { kind: "stationLabel", station: "missing" })).toBe(false);
        expect(elementExists(doc, { kind: "stationLabel", station: fulton.id })).toBe(true);
    });
});

describe("replaceBullet", () => {
    it("replaces a free bullet", () => {
        const next = { ...free, symbol: "T" };
        expect(replaceBullet(doc, next).bullets).toEqual([next]);
    });

    it("replaces a station bullet and leaves the rest", () => {
        const next = { ...c, symbol: "E" };
        const out = replaceBullet(doc, next);
        expect(out.stations[0].bullets).toEqual([a, next]);
        expect(out.bullets).toBe(doc.bullets);
    });

    it("leaves the document alone for a missing bullet", () => {
        expect(replaceBullet(doc, { ...free, id: "missing" })).toBe(doc);
    });
});

describe("renameStation", () => {
    it("changes only the name", () => {
        const out = renameStation(doc, fulton.id, "Broadway\nNassau");
        expect(out.stations[0].label).toEqual({ name: "Broadway\nNassau", point: { x: 0, y: 1 } });
        expect(out.stations[0].bullets).toBe(fulton.bullets);
    });

    it("leaves the document alone for a missing station", () => {
        expect(renameStation(doc, "missing", "Nowhere")).toBe(doc);
    });
});
