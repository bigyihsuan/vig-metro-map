import { describe, expect, it } from "vitest";
import { createBulletAppearance } from "./bullet";
import { createMapDocument } from "./document";
import { addLine, createLine, linePaths } from "./line";
import type { Point } from "./point";
import { rotatePoint, rotateStations, stepsToward } from "./rotate";
import { bulletPositions, createStation, isValidStationLayout, stationTransferBars } from "./station";

const origin = { x: 0, y: 0 };

describe("rotatePoint", () => {
    it("turns a row into a diagonal, keeping neighbors neighbors", () => {
        // Counterclockwise on screen: up and to the right.
        expect([1, 2, 3].map((x) => rotatePoint({ x, y: 0 }, origin, -1))).toEqual([
            { x: 1, y: -1 },
            { x: 2, y: -2 },
            { x: 3, y: -3 },
        ]);
    });

    it("turns clockwise on screen for positive steps", () => {
        expect(rotatePoint({ x: 2, y: 0 }, origin, 1)).toEqual({ x: 2, y: 2 });
        expect(rotatePoint({ x: 2, y: 0 }, origin, 2)).toEqual({ x: 0, y: 2 });
    });

    it("makes a true right-angle turn in two steps", () => {
        for (const p of [
            { x: 3, y: 1 },
            { x: -2, y: 5 },
            { x: 4, y: -4 },
        ]) {
            expect(rotatePoint(p, origin, 2)).toEqual({ x: -p.y, y: p.x });
        }
    });

    it("comes back after a full turn, either way", () => {
        const p = { x: 3, y: -1 };
        let q: Point = p;
        for (let i = 0; i < 8; i++) q = rotatePoint(q, origin, 1);
        expect(q).toEqual(p);
        expect(rotatePoint(rotatePoint(p, origin, 3), origin, -3)).toEqual(p);
    });

    it("turns about the pivot", () => {
        expect(rotatePoint({ x: 6, y: 5 }, { x: 5, y: 5 }, -1)).toEqual({ x: 6, y: 4 });
        expect(rotatePoint({ x: 5, y: 5 }, { x: 5, y: 5 }, 3)).toEqual({ x: 5, y: 5 });
    });
});

// Three single-bullet stations in a row, labelled below, and one in the way above.
const single = (x: number, y: number, name: string) =>
    createStation({ name, point: { x, y: y + 1 } }, [createBulletAppearance({ x, y }, name)]);
const row = [single(0, 0, "A"), single(1, 0, "B"), single(2, 0, "C")];
const rowIds = new Set(row.map((s) => s.id));

describe("rotateStations", () => {
    it("turns every bullet and moves each label with its station", () => {
        const out = rotateStations(createMapDocument(row), rowIds, origin, -1);
        expect(out?.stations.map((s) => s.bullets[0].point)).toEqual([
            { x: 0, y: 0 },
            { x: 1, y: -1 },
            { x: 2, y: -2 },
        ]);
        expect(out?.stations.map((s) => s.label.point)).toEqual([
            { x: 0, y: 1 },
            { x: 1, y: 0 },
            { x: 2, y: -1 },
        ]);
    });

    it("refuses to land on a station outside the group", () => {
        const doc = createMapDocument([...row, single(2, -2, "X")]);
        expect(rotateStations(doc, rowIds, origin, -1)).toBeNull();
        expect(rotateStations(doc, rowIds, origin, 1)).not.toBeNull();
    });

    it("changes nothing for whole turns", () => {
        const doc = createMapDocument(row);
        expect(rotateStations(doc, rowIds, origin, 8)).toBe(doc);
    });

    it("turns a station about its own bullet on the pivot", () => {
        const line = createStation(
            { name: "Line", point: { x: 0, y: -1 } },
            [
                createBulletAppearance({ x: -1, y: 0 }, "1"),
                createBulletAppearance({ x: 0, y: 0 }, "2"),
                createBulletAppearance({ x: 1, y: 0 }, "3"),
            ],
            undefined,
            origin,
        );
        const out = rotateStations(createMapDocument([line]), new Set([line.id]), origin, -1);
        expect(out?.stations[0].bullets.map((b) => b.point)).toEqual([
            { x: -1, y: 1 },
            { x: 0, y: 0 },
            { x: 1, y: -1 },
        ]);
    });

    it("keeps a station's shape about a far pivot, and its label beside its anchor", () => {
        // An L with its corner at (0, 0), arms east and south, labelled at (-2, 0).
        const l = createStation({ name: "L", point: { x: -2, y: 0 } }, [
            createBulletAppearance({ x: 0, y: 0 }, "1"),
            createBulletAppearance({ x: 1, y: 0 }, "2"),
            createBulletAppearance({ x: 0, y: 1 }, "3"),
        ]);
        const out = rotateStations(createMapDocument([l]), new Set([l.id]), { x: 5, y: 0 }, 3);
        const turned = out!.stations[0];
        expect(isValidStationLayout(turned.bullets.map((b) => b.point))).toBe(true);
        expect(stationTransferBars(turned).every((bar) => !bar.thin)).toBe(true);
        const corner = turned.bullets[0].point;
        expect(turned.label.point).toEqual({ x: corner.x - 2, y: corner.y });
    });
});

describe("turning a station anchored away from its corner", () => {
    // An L anchored at the end of one arm: corner at (2, 0), other arm down to (2, 1).
    const l = createStation({ name: "L", point: { x: 0, y: -1 } }, [
        createBulletAppearance({ x: 0, y: 0 }, "1"),
        createBulletAppearance({ x: 2, y: 0 }, "2"),
        createBulletAppearance({ x: 2, y: 1 }, "3"),
    ]);
    const ids = new Set([l.id]);
    const lengths = (s: typeof l) => {
        const [p, q, r] = bulletPositions(s);
        return [Math.hypot(q.x - p.x, q.y - p.y), Math.hypot(r.x - q.x, r.y - q.y)];
    };

    it("keeps every distance at every step, and undoes exactly", () => {
        for (let steps = 1; steps < 8; steps++) {
            const out = rotateStations(createMapDocument([l]), ids, { x: 3, y: 2 }, steps)!;
            const [long, short] = lengths(out.stations[0]);
            expect(long).toBeCloseTo(2);
            expect(short).toBeCloseTo(1);
            expect(rotateStations(out, ids, { x: 3, y: 2 }, -steps)?.stations[0]).toEqual(l);
        }
    });
});

describe("turning lines", () => {
    const [p, q] = [single(1, 0, "A"), single(6, 2, "A")];
    const doc = addLine(
        createMapDocument([p, q]),
        createLine(p.bullets[0], q.bullets[0], { kind: "turn", first: "horizontal" }),
    );
    const both = new Set([p.id, q.id]);
    const first = (steps: number, ids = both) => {
        const { shape } = rotateStations(doc, ids, origin, steps)!.lines[0];
        return shape.kind === "turn" ? shape.first : null;
    };

    it("turns a line between two turned stations with them, at every step", () => {
        expect([2, 6, -2].map((steps) => first(steps))).toEqual(["vertical", "vertical", "vertical"]);
        expect(first(4)).toBe("horizontal");
        expect([1, 3, 5, -1].map((steps) => first(steps))).toEqual(["falling", "rising", "falling", "rising"]);
        for (const steps of [2, 4, 6]) {
            const out = rotateStations(doc, both, origin, steps)!;
            const before = linePaths(doc).get(doc.lines[0].id)!.arc!;
            const after = linePaths(out).get(out.lines[0].id)!.arc!;
            expect(after.corner).toEqual(rotatePoint(before.corner, origin, steps));
            expect(after).toMatchObject({ radius: before.radius, clockwise: before.clockwise });
        }
    });

    it("swaps the legs of a 45-degree turn at every odd step", () => {
        const [line] = doc.lines;
        const bent = { ...doc, lines: [{ ...line, shape: { kind: "turn45", first: "straight" } as const }] };
        const legs = [1, 2, 3, 4].map((steps) => rotateStations(bent, both, origin, steps)!.lines[0].shape);
        expect(legs.map((s) => s.kind === "turn45" && s.first)).toEqual([
            "diagonal",
            "straight",
            "diagonal",
            "straight",
        ]);
    });

    it("turns both legs of a 135-degree turn", () => {
        const [line] = doc.lines;
        const sharp = {
            ...doc,
            lines: [{ ...line, shape: { kind: "turn135", first: "falling", last: "vertical" } as const }],
        };
        const turned = [1, 2, -1].map((steps) => rotateStations(sharp, both, origin, steps)!.lines[0].shape);
        expect(turned).toEqual([
            { kind: "turn135", first: "vertical", last: "rising" },
            { kind: "turn135", first: "rising", last: "horizontal" },
            { kind: "turn135", first: "horizontal", last: "falling" },
        ]);
    });

    it("leaves a line to a station that stays", () => {
        expect(first(2, new Set([p.id]))).toBe("horizontal");
    });

    it("divides a turned line on its new way", () => {
        // On the leg that the turned line starts along: down from (0, 1) to (0, 4).
        const under = single(0, 3, "A");
        const map = { ...doc, stations: [...doc.stations, under] };
        const out = rotateStations(map, both, origin, 2)!;
        expect(out.lines.map((l) => [l.from, l.to])).toEqual([
            [p.bullets[0].id, under.bullets[0].id],
            [under.bullets[0].id, q.bullets[0].id],
        ]);
    });
});

describe("stepsToward", () => {
    const doc = createMapDocument(row);

    it("points the bullet farthest from the pivot toward the pointer", () => {
        expect(stepsToward(doc, rowIds, origin, { x: 5, y: 0 })).toBe(0);
        expect(stepsToward(doc, rowIds, origin, { x: 4, y: -5 })).toBe(7);
        expect(stepsToward(doc, rowIds, origin, { x: 0, y: 3 })).toBe(2);
        // Pivot on the right end: the hand is A, pointing left.
        expect(stepsToward(doc, rowIds, { x: 2, y: 0 }, { x: 2, y: -4 })).toBe(2);
    });

    it("does not turn with the pointer on the pivot", () => {
        expect(stepsToward(doc, rowIds, origin, origin)).toBe(0);
    });
});
