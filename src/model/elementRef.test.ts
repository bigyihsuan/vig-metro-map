import { describe, expect, it } from "vitest";
import { createBullet, createBulletAppearance } from "./bullet";
import { createMapDocument } from "./document";
import {
    decodeElementRef,
    elementExists,
    encodeElementRef,
    getBullet,
    getBulletStation,
    getStation,
    addBullet,
    alignStationLabel,
    renameStation,
    replaceBullet,
    setLabelsHidden,
    type ElementRef,
} from "./elementRef";
import { createStation } from "./station";

const fulton = createStation({ name: "Fulton St", point: { x: 0, y: 1 } }, [
    createBulletAppearance({ x: 0, y: 0 }, "A"),
    createBulletAppearance({ x: 1, y: 0 }, "C"),
]);
const [a, c] = fulton.bullets;
const doc = createMapDocument([fulton]);

describe("encodeElementRef", () => {
    it("round-trips through decodeElementRef", () => {
        const refs: ElementRef[] = [
            { kind: "bullet", id: a.id },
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
    it("find bullets and stations by ID", () => {
        expect(getBullet(doc, { kind: "bullet", id: c.id })).toBe(c);
        expect(getStation(doc, { kind: "stationLabel", station: fulton.id })).toBe(fulton);
    });

    it("keep finding an element after others are removed", () => {
        const fewer = { ...doc, stations: [{ ...fulton, bullets: [c] }] };
        expect(getBullet(fewer, { kind: "bullet", id: c.id })).toBe(c);
    });

    it("report missing elements", () => {
        expect(elementExists(doc, { kind: "bullet", id: "missing" })).toBe(false);
        expect(elementExists(doc, { kind: "stationLabel", station: "missing" })).toBe(false);
        expect(elementExists(doc, { kind: "stationLabel", station: fulton.id })).toBe(true);
    });
});

describe("getBulletStation", () => {
    it("finds the station that owns a bullet", () => {
        expect(getBulletStation(doc, c)).toBe(fulton);
    });

    it("finds nothing for a bullet of a missing station", () => {
        expect(getBulletStation(doc, { ...c, station: "missing" })).toBeUndefined();
    });
});

describe("replaceBullet", () => {
    it("replaces a station bullet and leaves the rest", () => {
        const next = { ...c, symbol: "E" };
        const out = replaceBullet(doc, next);
        expect(out.stations[0].bullets).toEqual([a, next]);
    });

    it("leaves the document alone for a missing bullet", () => {
        expect(replaceBullet(doc, { ...c, id: "missing" })).toBe(doc);
    });
});

describe("addBullet", () => {
    it("adds a bullet to its station", () => {
        const e = createBullet(fulton.id, { x: 2, y: 0 }, "E");
        const out = addBullet(doc, e);
        expect(out.stations[0].bullets).toEqual([a, c, e]);
        expect(getBulletStation(out, e)).toBe(out.stations[0]);
    });

    it("leaves the document alone for a missing station", () => {
        expect(addBullet(doc, createBullet("missing", { x: 2, y: 0 }, "E"))).toBe(doc);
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

describe("alignStationLabel", () => {
    it("changes only the alignment", () => {
        const align = { horizontal: "left", vertical: "bottom" } as const;
        const out = alignStationLabel(doc, fulton.id, align);
        expect(out.stations[0].label).toEqual({ name: "Fulton St", point: { x: 0, y: 1 }, align });
        expect(out.stations[0].bullets).toBe(fulton.bullets);
    });

    it("leaves the document alone for a missing station", () => {
        expect(alignStationLabel(doc, "missing", { horizontal: "right", vertical: "top" })).toBe(doc);
    });
});

describe("setLabelsHidden", () => {
    const wallSt = createStation({ name: "Wall St", point: { x: 5, y: 1 } }, [
        createBulletAppearance({ x: 5, y: 0 }, "4"),
    ]);
    const two = createMapDocument([fulton, wallSt]);

    it("hides only the labels of the given stations", () => {
        const out = setLabelsHidden(two, [fulton.id], true);
        expect(out.stations[0].label).toEqual({ ...fulton.label, hidden: true });
        expect(out.stations[1]).toBe(wallSt);
    });

    it("shows labels again as they were", () => {
        const both = [fulton.id, wallSt.id];
        expect(setLabelsHidden(setLabelsHidden(two, both, true), both, false)).toEqual(two);
    });

    it("leaves the document alone when nothing changes", () => {
        const hidden = setLabelsHidden(two, [fulton.id], true);
        expect(setLabelsHidden(hidden, [fulton.id], true)).toBe(hidden);
        expect(setLabelsHidden(two, [fulton.id, "missing"], false)).toBe(two);
        expect(setLabelsHidden(two, ["missing"], true)).toBe(two);
    });
});
