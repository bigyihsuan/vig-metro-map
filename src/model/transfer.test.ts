import { describe, expect, it } from "vitest";
import { transferPathData } from "../components/transferPathData";
import { CELL_PX } from "../constants/units";
import { createBulletAppearance } from "./bullet";
import { createMapDocument, deleteBullet, deleteStation, type MapDocument } from "./document";
import { elementExists } from "./elementRef";
import { moveElement } from "./move";
import { rotateStations } from "./rotate";
import { createStation } from "./station";
import {
    addBranch,
    addTransfer,
    createTransfer,
    defaultTrunk,
    deleteTransfer,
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
const pathOf = (doc: MapDocument) => transferPath(doc, doc.transfers[0]);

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
        const d = transferPathData([[p(0, 0), p(3, 0), p(3, 2)]]);
        expect(numbers(d)).toMatch(/^M 0 0 L 2.5 0 A 0.5 0.5 0 0 \S+ 3 0.5 L 3 2$/);
        expect(d).toContain("0 0 1");
    });

    it("rounds two corners less where they share a short part", () => {
        const d = transferPathData([[p(0, 0), p(0, 2), p(0.5, 2), p(0.5, 4)]]);
        expect(d.match(/A \S+/g)).toEqual([`A ${CELL_PX / 4}`, `A ${CELL_PX / 4}`]);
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
