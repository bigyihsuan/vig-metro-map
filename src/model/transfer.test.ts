import { describe, expect, it } from "vitest";
import { transferDots, transferOutlineData, transferPathData } from "../components/transferPathData";
import { CELL_PX, DOTTED_TRANSFER_WIDTH, U_PX } from "../constants/units";
import { createBulletAppearance } from "./bullet";
import { createMapDocument, deleteBullet, deleteStation, type MapDocument } from "./document";
import { elementExists } from "./elementRef";
import { moveElement } from "./move";
import { rotateStations } from "./rotate";
import { createStation } from "./station";
import {
    addBranch,
    addTransfer,
    arcLength,
    arcPoint,
    bendThrough,
    createDottedTransfer,
    createTransfer,
    defaultBend,
    defaultTrunk,
    deleteTransfer,
    setTransferBend,
    setTransferTrunk,
    stationTransfers,
    traceTransfer,
    transferAt,
    transferPath,
    trunkThrough,
    turnTrunk,
    type TransferTrunk,
} from "./transfer";

const p = (x: number, y: number) => ({ x, y });
const stationAt = (name: string, ...points: [number, number][]) =>
    createStation(
        { name, point: p(0, 9) },
        points.map(([x, y]) => createBulletAppearance({ x, y }, name)),
    );

// As at 14 St: 1 2 3, then L, then F M, all in a row, joined by a trunk above them.
const west = stationAt("W", [0, 0], [1, 0], [2, 0]);
const middle = stationAt("L", [6, 0]);
const east = stationAt("E", [9, 0], [10, 0]);
const [w, l, e] = [west.bullets[2].id, middle.bullets[0].id, east.bullets[0].id];
const stations = createMapDocument([west, middle, east]);
const above: TransferTrunk = { axis: "horizontal", offset: -1 };
const transfer = createTransfer(w, e, above);
const pair = addTransfer(stations, transfer);
const branched = addBranch(pair, transfer.id, l);
const pathOf = (doc: MapDocument) => {
    const path = transferPath(doc, doc.transfers[0]);
    return path?.kind === "thin" ? path.strokes : undefined;
};

describe("traceTransfer", () => {
    it("is one straight stroke between bullets in a row or column", () => {
        expect(traceTransfer([p(0, 0), p(0, 4)], { axis: "vertical", offset: 0 })).toEqual([[p(0, 0), p(0, 4)]]);
        expect(traceTransfer([p(3, 0), p(0, 0)], { axis: "horizontal", offset: 0 })).toEqual([[p(0, 0), p(3, 0)]]);
        // Both legs run along the same line.
        expect(traceTransfer([p(0, 0), p(0, 4)], { axis: "horizontal", offset: 0 })).toEqual([[p(0, 0), p(0, 4)]]);
    });

    it("turns once with the trunk through the first bullet, whichever way it runs", () => {
        const ends = [p(0, 0), p(3, 2)];
        expect(traceTransfer(ends, { axis: "horizontal", offset: 0 })).toEqual([[p(0, 0), p(3, 0), p(3, 2)]]);
        expect(traceTransfer(ends, { axis: "vertical", offset: 0 })).toEqual([[p(0, 0), p(0, 2), p(3, 2)]]);
    });

    it("goes around with the trunk away from both, and branches off it at a T", () => {
        expect(pathOf(branched)).toEqual([
            [p(2, 0), p(2, -1), p(9, -1), p(9, 0)],
            [p(6, -1), p(6, 0)],
        ]);
    });

    it("does not round an end of the trunk with legs both ways, or a bullet on it", () => {
        const trunk: TransferTrunk = { axis: "horizontal", offset: 0 };
        expect(traceTransfer([p(0, 0), p(4, -2), p(4, 2)], trunk)).toEqual([
            [p(0, 0), p(4, 0)],
            [p(4, -2), p(4, 2)],
        ]);
        expect(traceTransfer([p(0, 0), p(4, 0), p(4, 2)], trunk)).toEqual([
            [p(0, 0), p(4, 0)],
            [p(4, 0), p(4, 2)],
        ]);
    });
});

describe("transferPathData", () => {
    const numbers = (d: string) => d.replace(/-?\d+(\.\d+)?/g, (n) => `${Number(n) / CELL_PX}`);

    it("rounds a corner within its own cell", () => {
        const d = transferPathData({ kind: "thin", strokes: [[p(0, 0), p(3, 0), p(3, 2)]] });
        expect(numbers(d)).toMatch(/^M 0 0 L 2.5 0 A 0.5 0.5 0 0 \S+ 3 0.5 L 3 2$/);
        expect(d).toContain("0 0 1");
    });

    it("rounds two corners less where they share a short part", () => {
        const d = transferPathData({ kind: "thin", strokes: [[p(0, 0), p(0, 2), p(0.5, 2), p(0.5, 4)]] });
        expect(d.match(/A \S+/g)).toEqual([`A ${CELL_PX / 4}`, `A ${CELL_PX / 4}`]);
    });
});

describe("transferOutlineData", () => {
    const AROUND = 10;
    /** The points of an outline, in world pixels, without the centers or sizes of its arcs. */
    const outlinePoints = (d: string) =>
        [...d.matchAll(/(\S+) (\S+)(?= [LAZ])/g)].map(([, x, y]) => ({ x: Number(x), y: Number(y) }));

    it("goes around a branched thin transfer in one path", () => {
        const path = transferPath(branched, branched.transfers[0])!;
        const d = transferOutlineData(path, AROUND);
        expect(d.match(/Z/g)).toHaveLength(1);
        // It turns back at each of the three bullets, on both sides of the leg there.
        for (const { x, y } of [p(2, 0), p(9, 0), p(6, 0)]) {
            for (const side of [-AROUND, AROUND]) {
                const target = { x: x * CELL_PX + side, y: y * CELL_PX };
                expect(outlinePoints(d).some((q) => Math.hypot(q.x - target.x, q.y - target.y) < 0.01)).toBe(true);
            }
        }
    });

    it("keeps its distance from a bent dotted transfer on both sides", () => {
        const arc = { from: p(0, 0), to: p(6, 0), bend: 90 };
        const d = transferOutlineData({ kind: "dotted", ...arc }, AROUND);
        expect(d.match(/Z/g)).toHaveLength(1);
        const radius = 3 * CELL_PX;
        for (const { x, y } of outlinePoints(d)) {
            const off = Math.abs(Math.hypot(x - radius, y) - radius);
            expect(Math.abs(off - AROUND)).toBeLessThan(0.5);
        }
    });
});

describe("addTransfer and addBranch", () => {
    it("adds a transfer and joins another station to it", () => {
        expect(pair.transfers).toEqual([transfer]);
        expect(branched.transfers).toEqual([{ ...transfer, bullets: [w, e, l] }]);
        expect(elementExists(branched, { kind: "transfer", id: transfer.id })).toBe(true);
        expect(stationTransfers(branched, middle.id)).toEqual(branched.transfers);
        expect(stationTransfers(pair, middle.id)).toEqual([]);
    });

    it("refuses bullets of the same station, missing ones, and ones already joined", () => {
        expect(addTransfer(stations, createTransfer(w, west.bullets[0].id, above))).toBe(stations);
        expect(addTransfer(stations, createTransfer(w, "missing", above))).toBe(stations);
        expect(addTransfer(pair, createTransfer(e, w, above))).toBe(pair);
        expect(addTransfer(branched, createTransfer(l, w, above))).toBe(branched);
        expect(addBranch(pair, transfer.id, east.bullets[1].id)).toBe(pair);
        expect(addBranch(pair, transfer.id, "missing")).toBe(pair);
        expect(addBranch(pair, "missing", l)).toBe(pair);
    });
});

describe("transferAt", () => {
    it("finds a transfer by its trunk, its legs and its branches, a little to the side too", () => {
        for (const at of [p(4, -1), p(4, -1.1), p(2.1, -0.6), p(6, -0.6)]) {
            expect(transferAt(branched, at)?.id).toBe(transfer.id);
        }
        // Without the branch, there is nothing there.
        expect(transferAt(pair, p(6, -0.6))).toBeUndefined();
        for (const at of [p(4, 0), p(4, -1.3), p(1.5, -1)]) expect(transferAt(branched, at)).toBeUndefined();
    });

    it("finds the topmost of several", () => {
        const over = createTransfer(w, l, above);
        expect(transferAt(addTransfer(pair, over), p(4, -1))).toBe(over);
    });
});

describe("deleting", () => {
    it("deletes only the transfer", () => {
        expect(deleteTransfer(branched, transfer.id)).toEqual(stations);
        expect(deleteTransfer(branched, "missing")).toBe(branched);
    });

    it("takes a deleted bullet or station out, and the transfer with it if one bullet is left", () => {
        expect(deleteStation(branched, middle.id).transfers).toEqual([transfer]);
        expect(deleteStation(pair, east.id).transfers).toEqual([]);
        expect(deleteBullet(pair, e)?.transfers).toEqual([]);
        expect(deleteBullet(pair, west.bullets[0].id)?.transfers).toEqual([transfer]);
    });

    it("keeps the trunk in place when its first bullet is deleted", () => {
        const lower = moveElement(branched, { kind: "stations", stations: [east.id] }, p(0, 3))!;
        const out = deleteBullet(lower, w)!;
        expect(out.transfers[0]).toMatchObject({ bullets: [e, l], trunk: { axis: "horizontal", offset: -4 } });
        expect(pathOf(out)?.[0]).toEqual([p(6, 0), p(6, -1), p(9, -1), p(9, 3)]);
    });
});

describe("moving and rotating", () => {
    it("follows its bullets, with the trunk going by the first", () => {
        const first = moveElement(pair, { kind: "stations", stations: [west.id] }, p(0, 2))!;
        expect(pathOf(first)).toEqual([[p(2, 2), p(2, 1), p(9, 1), p(9, 0)]]);
        const second = moveElement(pair, { kind: "stations", stations: [east.id] }, p(0, 2))!;
        expect(pathOf(second)).toEqual([[p(2, 0), p(2, -1), p(9, -1), p(9, 2)]]);
    });

    it("turns with its stations by right angles", () => {
        const ids = new Set([west.id, middle.id, east.id]);
        for (const steps of [2, 4, 6, -2]) {
            const out = rotateStations(branched, ids, p(0, 0), steps)!;
            let expected = pathOf(branched)!.flat();
            for (let i = 0; i < (steps + 8) % 8; i += 2) expected = expected.map(({ x, y }) => p(-y + 0, x));
            const byPlace = (a: { x: number; y: number }, b: { x: number; y: number }) => a.x - b.x || a.y - b.y;
            const actual = pathOf(out)!.flat();
            expect(actual.map(({ x, y }) => p(x + 0, y + 0)).sort(byPlace)).toEqual(
                expected.map(({ x, y }) => p(x + 0, y + 0)).sort(byPlace),
            );
        }
        // Only with all of them.
        expect(rotateStations(pair, new Set([east.id]), p(9, 0), 2)?.transfers).toEqual(pair.transfers);
        expect(turnTrunk(above, 4)).toEqual(above);
    });
});

describe("defaultTrunk", () => {
    const column = stationAt("C", [0, 0], [0, 1], [0, 2]);
    const lone = stationAt("O", [4, 5]);
    const doc = createMapDocument([column, lone]);
    const [top, , bottom] = column.bullets.map((b) => b.id);
    const [o] = lone.bullets.map((b) => b.id);

    it("runs straight between bullets in a row or column", () => {
        expect(defaultTrunk(doc, o, p(4, 0))).toEqual({ axis: "vertical", offset: 0 });
        expect(defaultTrunk(doc, o, p(0, 5))).toEqual({ axis: "horizontal", offset: 0 });
    });

    it("leaves a station's end along its row, but does not run over its other bullets", () => {
        expect(defaultTrunk(doc, bottom, p(4, 5), o).axis).toBe("vertical");
        expect(defaultTrunk(doc, top, p(4, 5), o).axis).toBe("horizontal");
    });

    it("goes by the row it arrives at when it leaves a lone bullet", () => {
        expect(defaultTrunk(doc, o, p(0, 2), bottom).axis).toBe("horizontal");
        expect(defaultTrunk(doc, o, p(0, 0), top).axis).toBe("vertical");
        expect(defaultTrunk(doc, o, p(1, 1)).axis).toBe("vertical");
    });
});

describe("trunkThrough", () => {
    it("runs at a right angle to the way the cell is farther", () => {
        expect(trunkThrough(p(2, 0), p(2, -1), false)).toEqual(above);
        expect(trunkThrough(p(2, 0), p(5, 1), false)).toEqual({ axis: "vertical", offset: 3 });
        expect(trunkThrough(p(2, 0), p(5, 1), true)).toEqual({ axis: "horizontal", offset: 1 });
    });
});

describe("dotted transfers", () => {
    const dotted = createDottedTransfer(w, e, 30);
    const doc = addTransfer(stations, dotted);
    const near = (at: { x: number; y: number }, x: number, y: number) => {
        expect(at.x).toBeCloseTo(x);
        expect(at.y).toBeCloseTo(y);
    };

    it("run along an arc, clockwise if the bend is positive", () => {
        const half = { from: p(0, 0), to: p(4, 0), bend: 90 };
        near(arcPoint(half, 0), 0, 0);
        near(arcPoint(half, 0.5), 2, -2);
        near(arcPoint(half, 1), 4, 0);
        near(arcPoint({ ...half, bend: -90 }, 0.5), 2, 2);
        near(arcPoint({ ...half, bend: 0 }, 0.25), 1, 0);
        expect(arcLength(half)).toBeCloseTo(2 * Math.PI);
        expect(arcLength({ ...half, bend: 0 })).toBe(4);
        expect(transferPathData({ kind: "dotted", ...half })).toMatch(/^M 0 0 A \S+ \S+ 0 0 1 /);
        expect(transferPathData({ kind: "dotted", ...half, bend: -90 })).toMatch(/^M 0 0 A \S+ \S+ 0 0 0 /);
    });

    it("bend through a cell, up to a half circle", () => {
        expect(bendThrough(p(0, 0), p(4, 0), p(2, -2))).toBe(90);
        expect(bendThrough(p(0, 0), p(4, 0), p(2, 2))).toBe(-90);
        expect(bendThrough(p(0, 0), p(4, 0), p(2, 0))).toBe(0);
        expect(bendThrough(p(0, 0), p(4, 0), p(2, -5))).toBe(90);
        expect(bendThrough(p(0, 0), p(4, 0), p(4, 0))).toBe(0);
        // Whichever way the ends are from each other, some point of the arc is close to the cell.
        for (const [from, to, cell] of [
            [p(0, 0), p(-6, 1), p(-3, 2)],
            [p(0, 0), p(-6, -1), p(-3, -2)],
            [p(1, 1), p(4, 8), p(1, 4)],
        ]) {
            const arc = { from, to, bend: bendThrough(from, to, cell) };
            const gaps = Array.from({ length: 201 }, (_, i) => arcPoint(arc, i / 200)).map((q) =>
                Math.hypot(q.x - cell.x, q.y - cell.y),
            );
            expect(Math.min(...gaps)).toBeLessThan(0.05);
        }
    });

    it("space their dots evenly between the edges of the bullets", () => {
        const dots = transferDots({ from: p(0, 0), to: p(4, 0), bend: 0 });
        const margin = (U_PX / 2 + DOTTED_TRANSFER_WIDTH) / CELL_PX;
        near(dots[0], margin, 0);
        near(dots[dots.length - 1], 4 - margin, 0);
        const steps = dots.slice(1).map((dot, i) => dot.x - dots[i].x);
        for (const step of steps) expect(step).toBeCloseTo(steps[0]);
        expect(transferDots({ from: p(0, 0), to: p(1, 0), bend: 0 })).toEqual([p(0.5, 0)]);
    });

    it("leave the end of a station along its row by default, as at 59 St", () => {
        const column = stationAt("Q", [0, 0], [0, 1]);
        const row = stationAt("4", [3, 6], [4, 6]);
        const map = createMapDocument([column, row]);
        const [f, four] = [column.bullets[1].id, row.bullets[0].id];
        const bend = defaultBend(map, f, p(3, 6), four);
        expect(bend).toBe(-31);
        // Nearly straight down at first.
        const first = arcPoint({ from: p(0, 1), to: p(3, 6), bend }, 0.01);
        expect(Math.abs(first.x) / (first.y - 1)).toBeLessThan(0.05);
    });

    it("bend fully by default between bullets side by side, below them whichever is first, as at Junius St", () => {
        const [three, livonia] = [stationAt("3", [0, 0]), stationAt("L", [5, 0])];
        const map = createMapDocument([three, livonia]);
        const [from, to] = [three.bullets[0].id, livonia.bullets[0].id];
        expect(defaultBend(map, from, p(5, 0), to)).toBe(-50);
        expect(defaultBend(map, to, p(0, 0), from)).toBe(50);
        expect(arcPoint({ from: p(0, 0), to: p(5, 0), bend: -50 }, 0.5).y).toBeGreaterThan(1);
        expect(arcPoint({ from: p(5, 0), to: p(0, 0), bend: 50 }, 0.5).y).toBeGreaterThan(1);
        // To the right of bullets above each other, down or up.
        for (const end of [p(0, 5), p(0, -5)]) {
            const bend = defaultBend(map, from, end);
            expect(Math.abs(bend)).toBe(50);
            expect(arcPoint({ from: p(0, 0), to: end, bend }, 0.5).x).toBeGreaterThan(1);
        }
    });

    it("leave vertically from a lone bullet by default, as near as the full bend allows, in every direction", () => {
        const lone = stationAt("O", [0, 0]);
        const map = createMapDocument([lone]);
        for (const [x, y] of [
            [3, 5],
            [-3, 5],
            [3, -5],
            [-3, -5],
        ]) {
            const bend = defaultBend(map, lone.bullets[0].id, p(x, y));
            expect(Math.abs(bend)).toBe(31);
            const first = arcPoint({ from: p(0, 0), to: p(x, y), bend }, 0.01);
            expect(Math.abs(first.x / first.y)).toBeLessThan(0.05);
        }
        expect(Math.abs(defaultBend(map, lone.bullets[0].id, p(6, 2)))).toBe(50);
        expect(
            arcPoint({ from: p(0, 0), to: p(6, 2), bend: defaultBend(map, lone.bullets[0].id, p(6, 2)) }, 0.5).y,
        ).toBeGreaterThan(1);
    });

    it("are added and picked like thin ones, but have a bend and no branches", () => {
        expect(doc.transfers).toEqual([dotted]);
        expect(addTransfer(doc, transfer)).toBe(doc);
        expect(addBranch(doc, dotted.id, l)).toBe(doc);
        expect(setTransferBend(doc, dotted.id, -10).transfers).toEqual([{ ...dotted, bend: -10 }]);
        expect(setTransferTrunk(doc, dotted.id, above)).toBe(doc);
        expect(setTransferBend(pair, transfer.id, 10)).toBe(pair);
        const middleOf = arcPoint({ from: p(2, 0), to: p(9, 0), bend: 30 }, 0.5);
        expect(transferAt(doc, middleOf)).toBe(dotted);
        expect(transferAt(doc, p(5.5, 0))).toBeUndefined();
    });

    it("are deleted with either bullet, and keep their bend when turned", () => {
        expect(deleteStation(doc, west.id).transfers).toEqual([]);
        expect(deleteStation(doc, middle.id).transfers).toEqual([dotted]);
        const ids = new Set([west.id, middle.id, east.id]);
        for (const steps of [1, 2, 4]) expect(rotateStations(doc, ids, p(0, 0), steps)?.transfers).toEqual([dotted]);
    });
});
