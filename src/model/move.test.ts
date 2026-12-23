import { describe, expect, it } from "vitest";
import { createBulletAppearance } from "./bullet";
import { createMapDocument } from "./document";
import { moveElement, moveSubjectStation } from "./move";
import { createStation } from "./station";

// A C E in a row at y = 0, labelled below; a lone G at (0, 3).
const penn = createStation({ name: "34 St", point: { x: 1, y: 1 } }, [
    createBulletAppearance({ x: 0, y: 0 }, "A"),
    createBulletAppearance({ x: 1, y: 0 }, "C"),
    createBulletAppearance({ x: 2, y: 0 }, "E"),
]);
const [a, c, e] = penn.bullets;
const hoyt = createStation({ name: "Hoyt", point: { x: 0, y: 4 } }, [createBulletAppearance({ x: 0, y: 3 }, "G")]);
const doc = createMapDocument([penn, hoyt]);

const points = (d: ReturnType<typeof createMapDocument> | null, i = 0) =>
    d?.stations[i].bullets.map((b) => b.point);

describe("moveSubjectStation", () => {
    it("finds the station of each kind of subject", () => {
        expect(moveSubjectStation(doc, { kind: "bullet", id: c.id })).toBe(penn);
        expect(moveSubjectStation(doc, { kind: "stationLabel", station: hoyt.id })).toBe(hoyt);
        expect(moveSubjectStation(doc, { kind: "station", station: penn.id })).toBe(penn);
        expect(moveSubjectStation(doc, { kind: "bullet", id: "missing" })).toBeUndefined();
    });
});

describe("moveElement", () => {
    it("leaves the document alone for a zero offset", () => {
        expect(moveElement(doc, { kind: "bullet", id: c.id }, { x: 0, y: 0 })).toBe(doc);
    });

    it("refuses a missing subject", () => {
        expect(moveElement(doc, { kind: "station", station: "missing" }, { x: 1, y: 0 })).toBeNull();
    });

    describe("a label", () => {
        it("moves only the label, onto any cell", () => {
            // Onto the G bullet: labels do not block cells.
            const out = moveElement(doc, { kind: "stationLabel", station: penn.id }, { x: -1, y: 2 });
            expect(out?.stations[0].label.point).toEqual({ x: 0, y: 3 });
            expect(out?.stations[0].bullets).toBe(penn.bullets);
        });
    });

    describe("a bullet", () => {
        it("moves along its line, leaving a gap", () => {
            const out = moveElement(doc, { kind: "bullet", id: e.id }, { x: 2, y: 0 });
            expect(points(out)).toEqual([
                { x: 0, y: 0 },
                { x: 1, y: 0 },
                { x: 4, y: 0 },
            ]);
            expect(out?.stations[0].label).toBe(penn.label);
        });

        it("moves to make an L", () => {
            expect(moveElement(doc, { kind: "bullet", id: e.id }, { x: -2, y: 1 })).not.toBeNull();
        });

        it("refuses a cell that breaks the station's shape", () => {
            expect(moveElement(doc, { kind: "bullet", id: e.id }, { x: 0, y: 2 })).toBeNull();
        });

        it("refuses another station's bullet", () => {
            const lone = createMapDocument([
                penn,
                createStation({ name: "Next", point: { x: 4, y: 1 } }, [createBulletAppearance({ x: 3, y: 0 }, "Q")]),
            ]);
            expect(moveElement(lone, { kind: "bullet", id: e.id }, { x: 1, y: 0 })).toBeNull();
        });

        it("swaps places with a bullet of its own station", () => {
            const out = moveElement(doc, { kind: "bullet", id: a.id }, { x: 2, y: 0 });
            const byId = new Map(out?.stations[0].bullets.map((b) => [b.id, b.point]));
            expect(byId.get(a.id)).toEqual({ x: 2, y: 0 });
            expect(byId.get(e.id)).toEqual({ x: 0, y: 0 });
            expect(byId.get(c.id)).toEqual({ x: 1, y: 0 });
        });
    });

    describe("a station", () => {
        it("moves its bullets and label together", () => {
            const out = moveElement(doc, { kind: "station", station: penn.id }, { x: 3, y: -2 });
            expect(points(out)).toEqual([
                { x: 3, y: -2 },
                { x: 4, y: -2 },
                { x: 5, y: -2 },
            ]);
            expect(out?.stations[0].label.point).toEqual({ x: 4, y: -1 });
            expect(out?.stations[1]).toBe(hoyt);
        });

        it("may land on cells it already holds", () => {
            expect(points(moveElement(doc, { kind: "station", station: penn.id }, { x: 1, y: 0 }))).toEqual([
                { x: 1, y: 0 },
                { x: 2, y: 0 },
                { x: 3, y: 0 },
            ]);
        });

        it("refuses to land a bullet on another station's bullet", () => {
            expect(moveElement(doc, { kind: "station", station: penn.id }, { x: 0, y: 3 })).toBeNull();
        });
    });
});
