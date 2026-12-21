import { describe, expect, it } from "vitest";
import { createBullet } from "./bullet";
import { createMapDocument, isCellOccupied } from "./document";
import { createStation, isValidStationName } from "./station";

describe("createStation", () => {
    const bullet = createBullet({ x: 0, y: 0 }, "A");

    it("builds a station from a label and bullets", () => {
        const label = { name: "Fulton St", point: { x: 1, y: 0 } };
        expect(createStation(label, [bullet])).toEqual({ label, bullets: [bullet] });
    });

    it("rejects a station with no bullets", () => {
        expect(() => createStation({ name: "Fulton St", point: { x: 0, y: 0 } }, [])).toThrow();
    });

    it("rejects a blank name", () => {
        expect(() => createStation({ name: " \n ", point: { x: 0, y: 0 } }, [bullet])).toThrow();
    });
});

describe("isValidStationName", () => {
    it("accepts names with line breaks", () => {
        expect(isValidStationName("161 St\nYankee Stadium")).toBe(true);
    });

    it("rejects empty and whitespace-only names", () => {
        expect(isValidStationName("")).toBe(false);
        expect(isValidStationName("  \n")).toBe(false);
    });
});

describe("isCellOccupied", () => {
    const doc = createMapDocument(
        [createBullet({ x: 0, y: 0 }, "A")],
        [createStation({ name: "Fulton St", point: { x: 5, y: 5 } }, [createBullet({ x: 2, y: 3 }, "2")])],
    );

    it("sees free bullets and station bullets", () => {
        expect(isCellOccupied(doc, { x: 0, y: 0 })).toBe(true);
        expect(isCellOccupied(doc, { x: 2, y: 3 })).toBe(true);
    });

    it("does not count a station label as occupying its cell", () => {
        expect(isCellOccupied(doc, { x: 5, y: 5 })).toBe(false);
    });
});
