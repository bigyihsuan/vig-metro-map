import { describe, expect, it } from "vitest";
import { createBulletAppearance } from "./bullet";
import { createMapDocument, type MapDocument } from "./document";
import { elementExists } from "./elementRef";
import {
    addLine,
    bulletAt,
    createLine,
    diagonalTurnStart,
    joinedLines,
    lineDrawGroups,
    lineEnds,
    linePaths,
    lowerJoinedLines,
    moveLineLayer,
    recolorLine,
    setLineStyle,
    snapToBullet,
    splitLines,
    turn135Options,
    turn45Start,
    turnStart,
    type Line,
} from "./line";
import { STRAIGHT, type LineShape } from "./linePath";

import { moveElement } from "./move";
import { createStation } from "./station";

const north = createStation({ name: "North", point: { x: 0, y: 1 } }, [
    createBulletAppearance({ x: 0, y: 0 }, "A", { color: "#007ec5" }),
    createBulletAppearance({ x: 1, y: 0 }, "C"),
]);
const south = createStation({ name: "South", point: { x: 0, y: 6 } }, [createBulletAppearance({ x: 3, y: 5 }, "A")]);
const doc = createMapDocument([north, south]);
const [a, c] = north.bullets;
const [a2] = south.bullets;
const joined = addLine(doc, createLine(a, a2));

describe("addLine", () => {
    it("adds a line in the starting bullet's color", () => {
        expect(joined.lines).toHaveLength(1);
        expect(joined.lines[0]).toMatchObject({ color: "#007ec5", from: a.id, to: a2.id });
        expect(elementExists(joined, { kind: "line", id: joined.lines[0].id })).toBe(true);
    });

    it("refuses other symbols, missing bullets, the same bullet, and bullets already joined", () => {
        expect(addLine(doc, createLine(c, a2))).toBe(doc);
        expect(addLine({ ...doc, stations: [north] }, createLine(a, a2)).lines).toEqual([]);
        expect(addLine(doc, createLine(a, a))).toBe(doc);
        expect(addLine(joined, createLine(a, a2))).toBe(joined);
        expect(addLine(joined, createLine(a2, a))).toBe(joined);
    });
});

/** A station with one bullet, on its anchor. */
const stop = (x: number, y: number, symbol = "A") =>
    createStation({ name: `${x},${y}`, point: { x, y: y + 1 } }, [createBulletAppearance({ x, y }, symbol)]);

/** Each line's ends, as the names of their stations. */
const routes = (d: MapDocument) =>
    d.lines.map((l) =>
        [l.from, l.to].map((id) => d.stations.find((s) => s.bullets.some((b) => b.id === id))!.label.name).join(" - "),
    );

describe("snapToBullet", () => {
    const [near, far, off] = [stop(1, 0), stop(8, 0), stop(6, 3)];
    const map = createMapDocument([stop(0, 0), near, far, off]);
    const aim = (x: number, y: number) => snapToBullet(map, { x: 0, y: 0 }, { x, y });

    it("takes the bullet under the snapped end, though the pointer is off it", () => {
        expect(aim(8.2, 2)).toEqual({ position: { x: 8, y: 0 }, bullet: far.bullets[0] });
    });

    it("takes a reachable bullet under the pointer, though another angle is nearer", () => {
        expect(aim(0.8, 0.4)).toEqual({ position: { x: 1, y: 0 }, bullet: near.bullets[0] });
    });

    it("takes no bullet that is off the line", () => {
        expect(aim(6, 3)).toEqual({ position: { x: 4.5, y: 4.5 }, bullet: undefined });
    });
});

describe("dividing lines", () => {
    const [s0, s2, s4, s6] = [stop(0, 0), stop(2, 0), stop(4, 0), stop(6, 0)];
    const [b0, b2, b4, b6] = [s0, s2, s4, s6].map((s) => s.bullets[0]);

    it("divides a new line at each bullet of its symbol, in order", () => {
        const map = createMapDocument([s4, s6, stop(3, 0, "C"), stop(5, 1), stop(8, 0), s0, s2]);
        const line = { ...createLine(b6, b0), color: "#ffffff" };
        const out = addLine(map, line);
        expect(routes(out)).toEqual(["6,0 - 4,0", "4,0 - 2,0", "2,0 - 0,0"]);
        expect(out.lines.every((l) => l.color === "#ffffff")).toBe(true);
        expect(out.lines[0].id).toBe(line.id);
        expect(new Set(out.lines.map((l) => l.id)).size).toBe(3);
    });

    it("keeps the parts of a divided line on its layer, in its style", () => {
        const line = { ...createLine(b0, b6), layer: 2, lineStyle: "striped" as const };
        const out = addLine(createMapDocument([s0, s2, s4, s6]), line);
        expect(out.lines.map((l) => l.layer)).toEqual([2, 2, 2]);
        expect(out.lines.map((l) => l.lineStyle)).toEqual(["striped", "striped", "striped"]);
    });

    it("divides along a diagonal trunk, off the grid", () => {
        const trunk = [0, 3, 6].map((k) =>
            createStation({ name: `${k}`, point: { x: k, y: k } }, [
                createBulletAppearance({ x: k, y: k }, "4"),
                createBulletAppearance({ x: k + 2, y: k - 2 }, "6"),
            ]),
        );
        const out = addLine(createMapDocument(trunk), createLine(trunk[0].bullets[1], trunk[2].bullets[1]));
        expect(routes(out)).toEqual(["0 - 3", "3 - 6"]);
    });

    it("refuses a line that others already cover, and fills in one they partly cover", () => {
        const map = createMapDocument([s0, s2, s4, s6]);
        const first = addLine(map, createLine(b2, b4));
        const all = addLine(first, createLine(b0, b6));
        expect(routes(all)).toEqual(["2,0 - 4,0", "0,0 - 2,0", "4,0 - 6,0"]);
        expect(all.lines[0]).toBe(first.lines[0]);
        expect(addLine(all, createLine(b0, b6))).toBe(all);
        expect(addLine(all, createLine(b4, b0))).toBe(all);
    });

    it("lets a line join bullets that each have other lines", () => {
        const top = stop(0, 5);
        const far = stop(6, 5);
        let map = createMapDocument([s0, s6, top, far]);
        map = addLine(map, createLine(b0, top.bullets[0]));
        map = addLine(map, createLine(b6, far.bullets[0]));
        expect(addLine(map, createLine(b0, b6)).lines).toHaveLength(3);
    });

    it("divides a line at a bullet added to it", () => {
        const before = addLine(createMapDocument([s0, s4]), createLine(b0, b4));
        const added = { ...before, stations: [...before.stations, s2] };
        expect(routes(splitLines(added, new Set([s2.id])))).toEqual(["0,0 - 2,0", "2,0 - 4,0"]);
        const other = stop(2, 0, "C");
        const withOther = { ...before, stations: [...before.stations, other] };
        expect(splitLines(withOther, new Set([other.id]))).toBe(withOther);
    });

    it("divides a line at a bullet moved onto it, and a line moved onto a bullet", () => {
        const off = stop(2, 3);
        const bulletOnto = addLine(createMapDocument([s0, s4, off]), createLine(b0, b4));
        const moved = moveElement(bulletOnto, { kind: "bullet", id: off.bullets[0].id }, { x: 0, y: -3 })!;
        expect(routes(moved)).toEqual(["0,0 - 2,3", "2,3 - 4,0"]);

        const end = stop(4, 4);
        const lineOnto = addLine(createMapDocument([s0, s2, end]), createLine(b0, end.bullets[0]));
        const swung = moveElement(lineOnto, { kind: "stations", stations: [end.id] }, { x: 0, y: -4 })!;
        expect(routes(swung)).toEqual(["0,0 - 2,0", "2,0 - 4,4"]);
    });

    it("leaves out parts that would lie on another line", () => {
        const off = stop(2, 3);
        const [o] = off.bullets;
        let map = createMapDocument([s0, s4, off]);
        for (const line of [createLine(b0, b4), createLine(b0, o), createLine(o, b4)]) map = addLine(map, line);
        const moved = moveElement(map, { kind: "bullet", id: o.id }, { x: 0, y: -3 })!;
        expect(moved.lines).toEqual(map.lines.slice(1));
    });
});

describe("dividing turns", () => {
    const turn: LineShape = { kind: "turn", first: "horizontal" };
    // Right along y = 0 to (7, 0), around (7, 1) at radius 1, and down x = 8 to (8, 5).
    const [start, end] = [stop(0, 0), stop(8, 5)];
    const line = createLine(start.bullets[0], end.bullets[0], turn);
    const divide = (...on: ReturnType<typeof stop>[]) => addLine(createMapDocument([start, end, ...on]), line);

    it("divides at bullets on both straight legs, up to where the arc starts and ends, leaving one turn", () => {
        const out = divide(stop(7, 0), stop(8, 3), stop(1, 0), stop(8, 1));
        expect(routes(out)).toEqual(["0,0 - 1,0", "1,0 - 7,0", "7,0 - 8,1", "8,1 - 8,3", "8,3 - 8,5"]);
        expect(out.lines.map((l) => l.shape)).toEqual([STRAIGHT, STRAIGHT, turn, STRAIGHT, STRAIGHT]);
    });

    it("divides where it would without lines beside it", () => {
        // An inner turn makes the line's radius 2, but not the bullet at (7, 0) any less on its way.
        const [a1, b1] = [stop(0, 1), stop(7, 5)];
        const map = addLine(
            createMapDocument([start, end, a1, b1, stop(7, 0)]),
            createLine(a1.bullets[0], b1.bullets[0], turn),
        );
        expect(routes(addLine(map, line)).slice(1)).toEqual(["0,0 - 7,0", "7,0 - 8,5"]);
    });

    it("does not divide at bullets at the corner, or on the straight way across", () => {
        const out = divide(stop(8, 0), stop(4, 2.5));
        expect(out.lines).toEqual([line]);
    });

    it("keeps the turn when a line's bullet moves", () => {
        const moved = moveElement(divide(), { kind: "stations", stations: [end.id] }, { x: 0, y: -2 })!;
        expect(moved.lines).toEqual([line]);
    });
});

describe("linePaths", () => {
    it("traces the document's lines together", () => {
        const turn: LineShape = { kind: "turn", first: "vertical" };
        // As the B and D between 59 St and 7 Av, and the E from 50 St.
        const top = createStation({ name: "59 St", point: { x: 0, y: 0 } }, [
            createBulletAppearance({ x: 2, y: 0 }, "B"),
            createBulletAppearance({ x: 3, y: 0 }, "D"),
        ]);
        const right = createStation({ name: "7 Av", point: { x: 7, y: 2 } }, [
            createBulletAppearance({ x: 7, y: 4 }, "B"),
            createBulletAppearance({ x: 7, y: 3 }, "D"),
            createBulletAppearance({ x: 7, y: 5 }, "E"),
        ]);
        const low = stop(2, 6, "E");
        const [lineB, lineD, lineE] = [
            createLine(top.bullets[0], right.bullets[0], turn),
            createLine(top.bullets[1], right.bullets[1], turn),
            createLine(low.bullets[0], right.bullets[2], turn),
        ];
        const paths = linePaths(createMapDocument([top, right, low], [lineB, lineD, lineE]));
        expect(paths.get(lineB.id)?.arc).toMatchObject({ radius: 2, start: { x: 2, y: 2 }, end: { x: 4, y: 4 } });
        expect(paths.get(lineD.id)?.arc).toMatchObject({ radius: 1, start: { x: 3, y: 2 }, end: { x: 4, y: 3 } });
        expect(paths.get(lineE.id)?.arc?.radius).toBe(1);
    });

    it("leaves out a line with a missing bullet", () => {
        expect(linePaths({ ...joined, stations: [north] }).size).toBe(0);
    });
});

describe("turnStart", () => {
    const at = (name: string, ...points: [number, number][]) =>
        createStation(
            { name, point: { x: 0, y: 0 } },
            points.map(([x, y]) => createBulletAppearance({ x, y }, "A")),
        );
    const column = at("column", [0, 1], [0, 2]);
    const rowOf = at("row", [5, 9], [6, 9]);
    const lone = at("lone", [20, 20]);
    const l = at("L", [30, 0], [31, 0], [30, 1]);
    const diagonal = at("diagonal", [40, 0], [41, 1]);
    const map = createMapDocument([column, rowOf, lone, l, diagonal]);
    const start = (from: typeof lone, to?: typeof lone, i = 0) => turnStart(map, from.bullets[i].id, to?.bullets[0].id);

    it("starts across the row of bullets it leaves, whatever it arrives at", () => {
        expect(start(column)).toBe("horizontal");
        expect(start(rowOf)).toBe("vertical");
        expect(start(column, column)).toBe("horizontal");
        expect(start(rowOf, rowOf)).toBe("vertical");
    });

    it("goes by the bullet's own arm of an L", () => {
        expect(start(l, undefined, 1)).toBe("vertical");
        expect(start(l, undefined, 2)).toBe("horizontal");
    });

    it("ends across the row it arrives at when it leaves none", () => {
        for (const from of [lone, l, diagonal]) {
            // Ending vertically, across a row, is starting horizontally.
            expect(start(from, rowOf)).toBe("horizontal");
            expect(start(from, column)).toBe("vertical");
            expect(start(from)).toBe("horizontal");
        }
    });

    it("counts a lone bullet's anchor as part of its row", () => {
        const local = createStation(
            { name: "local", point: { x: 0, y: 0 } },
            [createBulletAppearance({ x: 2, y: 0 }, "6")],
            undefined,
            { x: 0, y: 0 },
        );
        expect(turnStart(createMapDocument([local]), local.bullets[0].id)).toBe("vertical");
    });
});

describe("lineEnds", () => {
    it("follows the bullets as they move", () => {
        const [line] = joined.lines;
        expect(lineEnds(joined, line)).toEqual({ from: { x: 0, y: 0 }, to: { x: 3, y: 5 } });
        const moved = moveElement(joined, { kind: "stations", stations: [south.id] }, { x: 1, y: 1 })!;
        expect(lineEnds(moved, line)).toEqual({ from: { x: 0, y: 0 }, to: { x: 4, y: 6 } });
    });

    it("gives nothing when a bullet is missing", () => {
        expect(lineEnds({ ...joined, stations: [north] }, joined.lines[0])).toBeNull();
    });

    it("ends at a bullet off the grid in a diagonal station", () => {
        const diagonal = createStation({ name: "Diagonal", point: { x: 0, y: 9 } }, [
            createBulletAppearance({ x: 10, y: 10 }, "B"),
            createBulletAppearance({ x: 11, y: 11 }, "A"),
        ]);
        const out = addLine(createMapDocument([north, diagonal]), createLine(a, diagonal.bullets[1]));
        const ends = lineEnds(out, out.lines[0])!;
        expect(ends.to.x).toBeCloseTo(10 + Math.SQRT1_2);
        expect(ends.to.y).toBeCloseTo(10 + Math.SQRT1_2);
    });
});

describe("recolorLine", () => {
    it("changes only the color", () => {
        const [line] = joined.lines;
        expect(recolorLine(joined, line.id, "#ffffff").lines).toEqual([{ ...line, color: "#ffffff" }]);
        expect(recolorLine(joined, "missing", "#ffffff")).toBe(joined);
    });
});

describe("setLineStyle", () => {
    it("changes only that line's style", () => {
        const [line] = joined.lines;
        expect(setLineStyle(joined, line.id, "striped").lines).toEqual([{ ...line, lineStyle: "striped" }]);
        expect(setLineStyle(joined, "missing", "striped")).toBe(joined);
    });
});

/** Lines on these layers, each apart from the others. */
const layered = (...layers: number[]) =>
    layers.map((layer, i): Line => ({
        id: `${i}`,
        service: null,
        color: "#000000",
        from: `${i}a`,
        to: `${i}b`,
        shape: STRAIGHT,
        layer,
        lineStyle: "solid",
    }));

describe("moveLineLayer", () => {
    const layersAfter = (layers: number[], move: Parameters<typeof moveLineLayer>[2]) =>
        moveLineLayer(createMapDocument([], layered(...layers)), "0", move).lines.map((l) => l.layer);

    it("moves a line past every other, or by one layer", () => {
        expect(layersAfter([0, 3, -2], "top")).toEqual([4, 3, -2]);
        expect(layersAfter([0, 3, -2], "up")).toEqual([1, 3, -2]);
        expect(layersAfter([0, 3, -2], "down")).toEqual([-1, 3, -2]);
        expect(layersAfter([0, 3, -2], "bottom")).toEqual([-3, 3, -2]);
    });

    it("moves a line off a top or bottom layer it shares", () => {
        expect(layersAfter([0, 0], "top")).toEqual([1, 0]);
        expect(layersAfter([0, 0], "bottom")).toEqual([-1, 0]);
    });

    it("changes nothing past the top or bottom, for an only line, or for a missing one", () => {
        const map = createMapDocument([], layered(2, 0));
        for (const move of ["top", "up"] as const) expect(moveLineLayer(map, "0", move)).toBe(map);
        for (const move of ["down", "bottom"] as const) expect(moveLineLayer(map, "1", move)).toBe(map);
        const only = createMapDocument([], layered(0));
        for (const move of ["top", "up", "down", "bottom"] as const) {
            expect(moveLineLayer(only, "0", move)).toBe(only);
            expect(moveLineLayer(map, "missing", move)).toBe(map);
        }
    });
});

describe("lineDrawGroups", () => {
    it("goes from the lowest layer to the highest, keeping the order within one", () => {
        const [a, b, c, d] = layered(10, 0, -1, 0);
        expect(lineDrawGroups([a, b, c, d])).toEqual([[c], [b], [d], [a]]);
    });

    it("groups lines that meet only within a layer", () => {
        const [a, b, c] = layered(0, 1, 0).map((l) => ({ ...l, from: "shared" }));
        expect(lineDrawGroups([a, b, c])).toEqual([[a, c], [b]]);
    });
});

describe("lowerJoinedLines", () => {
    it("gives the lines meeting a line from lower layers, bottom to top", () => {
        const [line, low, lowest, same, higher, apart] = layered(1, 0, -1, 1, 2, 0);
        const meeting = [
            { ...low, to: line.from },
            { ...lowest, from: line.to },
            { ...same, from: line.to },
            { ...higher, from: line.to },
        ];
        expect(lowerJoinedLines([line, ...meeting, apart], line)).toEqual([meeting[1], meeting[0]]);
    });
});

describe("bulletAt", () => {
    it("finds the bullet under a position", () => {
        expect(bulletAt(doc, { x: 0.9, y: 0.2 })).toBe(c);
        expect(bulletAt(doc, { x: 0.4, y: 0.4 })).toBeUndefined();
    });
});

describe("joinedLines", () => {
    it("groups lines that meet, even through a later line", () => {
        const line = (from: string, to: string): Line => ({
            id: from + to,
            service: null,
            color: "#000000",
            from,
            to,
            shape: STRAIGHT,
            layer: 0,
            lineStyle: "solid",
        });
        const [ab, xy, cd, bc] = [line("a", "b"), line("x", "y"), line("c", "d"), line("b", "c")];
        expect(joinedLines([ab, xy, cd, bc])).toEqual([[ab, cd, bc], [xy]]);
    });
});

describe("45-degree turns in the document", () => {
    const at = (name: string, ...points: [number, number][]) =>
        createStation(
            { name, point: { x: 0, y: 0 } },
            points.map(([x, y]) => createBulletAppearance({ x, y }, "A")),
        );

    it("divides at bullets on both legs, leaving one turn", () => {
        const shape: LineShape = { kind: "turn45", first: "straight" };
        const [start, a, b, end] = [at("start", [0, 0]), at("a", [2, 0]), at("b", [6, -2]), at("end", [8, -4])];
        const line = createLine(start.bullets[0], end.bullets[0], shape);
        const out = addLine(createMapDocument([start, a, b, end]), line);
        expect(out.lines.map((l) => l.shape)).toEqual([STRAIGHT, shape, STRAIGHT]);
        expect(linePaths(out).get(out.lines[1].id)!.arc!.corner).toEqual({ x: 4, y: 0 });
    });

    it("starts across the row it leaves, or else ends across the one it arrives at", () => {
        const column = at("column", [0, 0], [0, 1]);
        const diagonal = at("diagonal", [10, -5], [11, -4]);
        const lone = at("lone", [20, 20]);
        const map = createMapDocument([column, diagonal, lone]);
        const start = (from: typeof lone, to: { x: number; y: number }, toStation?: typeof lone) =>
            turn45Start(map, from.bullets[0].id, to, toStation?.bullets[0].id);
        expect(start(column, { x: 10, y: -5 }, diagonal)).toBe("straight");
        // The straight leg would run along the column.
        expect(start(column, { x: 5, y: -10 })).toBe("diagonal");
        expect(start(diagonal, { x: 0, y: 0 }, column)).toBe("diagonal");
        expect(start(lone, { x: 10, y: -5 }, diagonal)).toBe("straight");
        expect(start(lone, { x: 0, y: 10 }, column)).toBe("diagonal");
        expect(start(lone, { x: 0, y: 10 })).toBe("straight");
    });
});

describe("90-degree turns with diagonal legs in the document", () => {
    it("divides at bullets on both legs, leaving one turn", () => {
        const shape: LineShape = { kind: "turn", first: "falling" };
        const [start, a, b, end] = [stop(0, 0), stop(2, 2), stop(6, 2), stop(8, 0)];
        // In the row of its ends, but not on its way.
        const between = stop(4, 0);
        const line = createLine(start.bullets[0], end.bullets[0], shape);
        const out = addLine(createMapDocument([start, a, b, between, end]), line);
        expect(routes(out)).toEqual(["0,0 - 2,2", "2,2 - 6,2", "6,2 - 8,0"]);
        expect(out.lines.map((l) => l.shape)).toEqual([STRAIGHT, shape, STRAIGHT]);
        expect(linePaths(out).get(out.lines[1].id)!.arc!.corner).toEqual({ x: 4, y: 4 });
    });

    it("starts across the diagonal row it leaves, or else ends across the one it arrives at", () => {
        const at = (name: string, ...points: [number, number][]) =>
            createStation(
                { name, point: { x: 0, y: 0 } },
                points.map(([x, y]) => createBulletAppearance({ x, y }, "A")),
            );
        const falling = at("falling", [0, 0], [1, 1]);
        const rising = at("rising", [10, 0], [11, -1]);
        const column = at("column", [20, 0], [20, 1]);
        const map = createMapDocument([falling, rising, column]);
        const start = (from: typeof falling, to?: typeof falling) =>
            diagonalTurnStart(map, from.bullets[0].id, to?.bullets[0].id);
        expect(start(falling)).toBe("rising");
        expect(start(rising, falling)).toBe("falling");
        expect(start(column, rising)).toBe("rising");
        expect(start(column)).toBe("falling");
    });
});

describe("135-degree turns in the document", () => {
    const shape: LineShape = { kind: "turn135", first: "falling", last: "vertical" };

    it("divides at bullets on both legs, leaving one turn", () => {
        const [start, a, b, end] = [stop(0, 0), stop(3, 3), stop(10, 5), stop(10, 2)];
        const line = createLine(start.bullets[0], end.bullets[0], shape);
        const out = addLine(createMapDocument([start, a, b, end]), line);
        expect(routes(out)).toEqual(["0,0 - 3,3", "3,3 - 10,5", "10,5 - 10,2"]);
        expect(out.lines.map((l) => l.shape)).toEqual([STRAIGHT, shape, STRAIGHT]);
        expect(linePaths(out).get(out.lines[1].id)!.arc!.corner).toEqual({ x: 10, y: 10 });
    });

    it("leaves and arrives across rows if it can", () => {
        // As at Broad Channel, a diagonal station.
        const broad = createStation({ name: "Broad Channel", point: { x: 0, y: 0 } }, [
            createBulletAppearance({ x: 0, y: 0 }, "A"),
            createBulletAppearance({ x: -1, y: 1 }, "S"),
        ]);
        const beach = stop(8, 3);
        const row = createStation({ name: "Row", point: { x: 20, y: 0 } }, [
            createBulletAppearance({ x: 20, y: 1 }, "A"),
            createBulletAppearance({ x: 21, y: 1 }, "C"),
        ]);
        const map = createMapDocument([broad, beach, row]);
        const best = (from: typeof broad, to: { x: number; y: number }, toId?: string) =>
            turn135Options(map, from.bullets[0].id, to, toId)[0];
        expect(best(broad, { x: 8, y: 3 }, beach.bullets[0].id)).toEqual(shape);
        expect(best(beach, { x: 20, y: 1 }, row.bullets[0].id).last).toBe("vertical");
        expect(best(row, { x: 8, y: 3 }).first).toBe("vertical");
    });
});
