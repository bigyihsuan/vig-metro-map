import { describe, expect, it } from "vitest";
import { createBulletAppearance } from "./bullet";
import { createMapDocument } from "./document";
import { moveElement, moveElementTo, moveSubjectStations } from "./move";
import { bulletPositions, createStation } from "./station";

// A C E in a row at y = 0, labelled below; a lone G at (0, 3).
const penn = createStation({ name: "34 St", point: { x: 1, y: 1 } }, [
    createBulletAppearance({ x: 0, y: 0 }, "A"),
    createBulletAppearance({ x: 1, y: 0 }, "C"),
    createBulletAppearance({ x: 2, y: 0 }, "E"),
]);
const [a, c, e] = penn.bullets;
const hoyt = createStation({ name: "Hoyt", point: { x: 0, y: 4 } }, [createBulletAppearance({ x: 0, y: 3 }, "G")]);
const doc = createMapDocument([penn, hoyt]);

const points = (d: ReturnType<typeof createMapDocument> | null, i = 0) => d?.stations[i].bullets.map((b) => b.point);

describe("moveSubjectStations", () => {
    it("finds the stations of each kind of subject", () => {
        expect(moveSubjectStations(doc, { kind: "bullet", id: c.id })).toEqual([penn]);
        expect(moveSubjectStations(doc, { kind: "stationLabel", station: hoyt.id })).toEqual([hoyt]);
        expect(moveSubjectStations(doc, { kind: "stations", stations: [hoyt.id, penn.id] })).toEqual([penn, hoyt]);
        expect(moveSubjectStations(doc, { kind: "stations", stations: [penn.id, "missing"] })).toEqual([penn]);
        expect(moveSubjectStations(doc, { kind: "bullet", id: "missing" })).toEqual([]);
    });
});

describe("moveElement", () => {
    it("leaves the document alone for a zero offset", () => {
        expect(moveElement(doc, { kind: "bullet", id: c.id }, { x: 0, y: 0 })).toBe(doc);
    });

    it("refuses a missing subject", () => {
        expect(moveElement(doc, { kind: "stations", stations: ["missing"] }, { x: 1, y: 0 })).toBeNull();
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
            const out = moveElement(doc, { kind: "stations", stations: [penn.id] }, { x: 3, y: -2 });
            expect(points(out)).toEqual([
                { x: 3, y: -2 },
                { x: 4, y: -2 },
                { x: 5, y: -2 },
            ]);
            expect(out?.stations[0].label.point).toEqual({ x: 4, y: -1 });
            expect(out?.stations[1]).toBe(hoyt);
        });

        it("may land on cells it already holds", () => {
            expect(points(moveElement(doc, { kind: "stations", stations: [penn.id] }, { x: 1, y: 0 }))).toEqual([
                { x: 1, y: 0 },
                { x: 2, y: 0 },
                { x: 3, y: 0 },
            ]);
        });

        it("refuses to land a bullet on another station's bullet", () => {
            expect(moveElement(doc, { kind: "stations", stations: [penn.id] }, { x: 0, y: 3 })).toBeNull();
        });
    });

    describe("a group of stations", () => {
        const both = { kind: "stations", stations: [penn.id, hoyt.id] } as const;

        it("moves every station's bullets and label", () => {
            const out = moveElement(doc, both, { x: 0, y: 1 });
            expect(points(out, 0)).toEqual([
                { x: 0, y: 1 },
                { x: 1, y: 1 },
                { x: 2, y: 1 },
            ]);
            expect(points(out, 1)).toEqual([{ x: 0, y: 4 }]);
            expect(out?.stations[1].label.point).toEqual({ x: 0, y: 5 });
        });

        it("may land a bullet where another station of the group was", () => {
            // A at (0, 0) lands on G's old cell (0, 3) as G moves away.
            expect(moveElement(doc, both, { x: 0, y: 3 })).not.toBeNull();
        });

        it("refuses a station outside the group", () => {
            const three = createMapDocument([
                penn,
                hoyt,
                createStation({ name: "Out", point: { x: 5, y: 1 } }, [createBulletAppearance({ x: 4, y: 3 }, "Q")]),
            ]);
            expect(moveElement(three, both, { x: 4, y: 0 })).toBeNull();
        });
    });
});

describe("anchors", () => {
    const station = (points: [number, number][], anchor?: { x: number; y: number }) =>
        createStation(
            { name: "S", point: { x: 0, y: 9 } },
            points.map(([x, y]) => createBulletAppearance({ x, y }, "")),
            undefined,
            anchor,
        );

    it("move with a whole station", () => {
        const out = moveElement(doc, { kind: "stations", stations: [penn.id] }, { x: 3, y: -2 });
        expect(out?.stations[0].anchor).toEqual({ x: 3, y: -2 });
    });

    it("move with a station's only bullet, staying as far from it", () => {
        const local = station([[2, -2]], { x: 0, y: 0 });
        const id = local.bullets[0].id;
        const out = moveElement(createMapDocument([local]), { kind: "bullet", id }, { x: 1, y: 0 });
        expect(out?.stations[0].anchor).toEqual({ x: 1, y: 0 });
        expect(points(out)).toEqual([{ x: 3, y: -2 }]);
    });

    it("stay when the bullet on them moves along the line", () => {
        const out = moveElement(doc, { kind: "bullet", id: a.id }, { x: 3, y: 0 });
        expect(out?.stations[0].anchor).toEqual({ x: 0, y: 0 });
    });

    it("go with the bullet on them when the new shape leaves them out", () => {
        const pair = station([
            [0, 0],
            [1, 0],
        ]);
        const id = pair.bullets[0].id;
        const out = moveElement(createMapDocument([pair]), { kind: "bullet", id }, { x: 1, y: 1 });
        expect(out?.stations[0].anchor).toEqual({ x: 1, y: 1 });
    });
});

describe("moveElementTo", () => {
    it("puts a bullet in the diagonal slot nearest the pointer", () => {
        const pair = createStation({ name: "S", point: { x: 0, y: 9 } }, [
            createBulletAppearance({ x: 0, y: 0 }, "1"),
            createBulletAppearance({ x: 1, y: 0 }, "2"),
        ]);
        const subject = { kind: "bullet", id: pair.bullets[1].id } as const;
        const out = moveElementTo(createMapDocument([pair]), subject, { x: 1, y: 0 }, { x: 1.4, y: 1.45 });
        expect(points(out)).toEqual([
            { x: 0, y: 0 },
            { x: 2, y: 2 },
        ]);
    });

    it("refuses a spot near no slot", () => {
        const subject = { kind: "bullet", id: e.id } as const;
        expect(moveElementTo(doc, subject, { x: 2, y: 0 }, { x: 7, y: 5 })).toBeNull();
    });
});

describe("overlapping off the grid", () => {
    it("refuses a bullet that overlaps a diagonal station's without sharing its cell", () => {
        const diagonal = createStation({ name: "D", point: { x: 0, y: 9 } }, [
            createBulletAppearance({ x: 0, y: 0 }, "1"),
            createBulletAppearance({ x: 1, y: 1 }, "2"),
            createBulletAppearance({ x: 2, y: 2 }, "3"),
        ]);
        expect(bulletPositions(diagonal)[2].x).toBeCloseTo(Math.SQRT2);
        const lone = createStation({ name: "L", point: { x: 5, y: 9 } }, [createBulletAppearance({ x: 5, y: 1 }, "")]);
        const both = createMapDocument([diagonal, lone]);
        const subject = { kind: "stations", stations: [lone.id] } as const;
        // Onto (2, 1), a cell no slot is numbered by.
        expect(moveElement(both, subject, { x: -3, y: 0 })).toBeNull();
        // Onto (3, 1), clear of it.
        expect(moveElement(both, subject, { x: -2, y: 0 })).not.toBeNull();
    });
});
