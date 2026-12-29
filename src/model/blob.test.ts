import { describe, expect, it } from "vitest";
import { blobCornerData, blobSpineData } from "../components/blobPathData";
import { CELL_PX, U_PX } from "../constants/units";
import { blobSpine } from "./blob";
import { createBulletAppearance } from "./bullet";
import { createMapDocument, deleteBullet, deleteStation } from "./document";
import type { LineEnds } from "./linePath";
import { distance } from "./point";
import { bulletPositions, createStation, type Station } from "./station";
import {
    addBranch,
    addTransfer,
    createTransfer,
    joinInBlob,
    stationTransfers,
    transferAt,
    transferDrawOrder,
    transferPath,
} from "./transfer";

const p = (x: number, y: number) => ({ x, y });
const stationAt = (...points: [number, number][]) =>
    createStation(
        { name: "Station", point: p(0, 9) },
        points.map(([x, y]) => createBulletAppearance({ x, y }, "A")),
    );

/** A spine's segments as text, each from its left or top end, in order. */
const shown = (spine: LineEnds[]) =>
    spine
        .map(({ from, to }) =>
            [from, to]
                .sort((a, b) => a.x - b.x || a.y - b.y)
                .map(({ x, y }) => `${+x.toFixed(2) + 0},${+y.toFixed(2) + 0}`)
                .join(" "),
        )
        .sort();

/** Whether a spine goes through every bullet, and is all in one piece. */
function expectWhole(stations: Station[], spine: LineEnds[]): void {
    const onSpine = (q: { x: number; y: number }) =>
        spine.some(({ from, to }) => distance(from, q) + distance(q, to) - distance(from, to) < 1e-6);
    for (const q of stations.flatMap(bulletPositions)) expect(onSpine(q)).toBe(true);
    const reached = [spine[0].from];
    for (const q of reached) {
        for (const { from, to } of spine) {
            const other = distance(from, q) < 1e-6 ? to : distance(to, q) < 1e-6 ? from : null;
            if (other && !reached.some((r) => distance(r, other) < 1e-6)) reached.push(other);
        }
    }
    for (const { from } of spine) expect(reached.some((r) => distance(r, from) < 1e-6)).toBe(true);
}

describe("blobSpine", () => {
    it("runs straight through stations in a row, as at 14 St-Union Sq", () => {
        const stations = [stationAt([8, 0]), stationAt([0, 0], [1, 0], [2, 0]), stationAt([4, 0], [5, 0])];
        const spine = blobSpine(stations);
        expect(shown(spine)).toEqual(["0,0 2,0", "2,0 4,0", "4,0 5,0", "5,0 8,0"]);
        expectWhole(stations, spine);
    });

    it("branches off a row at a right angle, as at Fulton St, whatever order the stations are in", () => {
        const row = [stationAt([0, 0], [1, 0]), stationAt([6, 0], [7, 0]), stationAt([11, 0], [12, 0])];
        const below = stationAt([3, 1], [3, 2]);
        const expected = ["0,0 1,0", "1,0 3,0", "11,0 12,0", "3,0 3,1", "3,0 6,0", "3,1 3,2", "6,0 7,0", "7,0 11,0"];
        for (const stations of [
            [...row, below],
            [below, ...row],
        ]) {
            expect(shown(blobSpine(stations))).toEqual(expected);
            expectWhole(stations, blobSpine(stations));
        }
    });

    it("joins the end of a row to the corner of a diagonal, as at 34 St-Herald Sq", () => {
        const diagonal = stationAt([0, 0], [1, -1], [2, -2], [3, -3]);
        const stations = [diagonal, stationAt([3, 0], [4, 0], [5, 0])];
        const spine = blobSpine(stations);
        expect(shown(spine)).toEqual(["0,0 2.12,-2.12", "0,0 3,0", "3,0 5,0"]);
        expectWhole(stations, spine);
    });

    it("goes on diagonally to a lone bullet, as at Times Sq", () => {
        const stations = [stationAt([0, 0]), stationAt([1, 0], [2, 0], [3, 0]), stationAt([4, -1])];
        expect(shown(blobSpine(stations))).toEqual(["0,0 1,0", "1,0 3,0", "3,0 4,-1"]);
    });

    it("joins bullets that are slightly out of line by a slant, as at Jackson Hts", () => {
        // The lower 7 is drawn at about (0.7, 0.7).
        const stations = [stationAt([0, 0], [1, 1]), stationAt([1, 3], [1, 4])];
        expect(shown(blobSpine(stations))).toEqual(["0,0 0.71,0.71", "0.71,0.71 1,3", "1,3 1,4"]);
    });

    it("turns by 45 degrees between rows that are not in line, along them where it can", () => {
        const stations = [stationAt([0, 0], [1, 0]), stationAt([7, 2], [7, 3])];
        const spine = blobSpine(stations);
        expect(shown(spine)).toEqual(["0,0 1,0", "1,0 5,0", "5,0 7,2", "7,2 7,3"]);
        expectWhole(stations, spine);
    });
});

describe("blobCornerData", () => {
    const corner = [
        { from: p(0, 0), to: p(4, 0) },
        { from: p(4, 0), to: p(4, 4) },
    ];
    const arcs = (d: string) => d.match(/A/g)?.length ?? 0;

    it("rounds each inner corner around the same center for every width", () => {
        const radius = (halfWidth: number) => Number(/A (\S+)/.exec(blobCornerData(corner, halfWidth))?.[1]);
        expect(radius(30)).toBeCloseTo(radius(33) + 3);
        expect(arcs(blobCornerData(corner, 30))).toBe(1);
        // The strokes' edges are 30 px to the left of and below the spine there.
        const [, x1, y1, x2, y2] = /L (\S+) (\S+) A .* 0 0 0 (\S+) (\S+) Z/
            .exec(blobCornerData(corner, 30))!
            .map(Number);
        const cx = 4 * CELL_PX;
        const [below, beside] = [
            [x1, y1],
            [x2, y2],
        ].sort((q, r) => r[0] - q[0]);
        expect(below[0]).toBeCloseTo(cx - 30);
        expect(below[1]).toBeCloseTo(45);
        expect(beside[0]).toBeCloseTo(cx - 45);
        expect(beside[1]).toBeCloseTo(30);
    });

    it("rounds both corners of a T, and none along a straight line or without room", () => {
        const straight = [
            { from: p(0, 0), to: p(2, 0) },
            { from: p(2, 0), to: p(4, 0) },
        ];
        expect(blobCornerData(straight, 30)).toBe("");
        expect(arcs(blobCornerData([...straight, { from: p(2, 3), to: p(2, 0) }], 30))).toBe(2);
        expect(blobCornerData([straight[0], { from: p(2, 0), to: p(2, 0.5) }], 30)).toBe("");
        expect(blobSpineData(straight)).toBe(`M 0 0 L ${2 * CELL_PX} 0 M ${2 * CELL_PX} 0 L ${4 * CELL_PX} 0`);
    });
});

describe("joinInBlob", () => {
    const [a, b, c, d] = [0, 3, 6, 9].map((x) => stationAt([x, 0], [x, 1]));
    const doc = createMapDocument([a, b, c, d]);
    const stationsOf = (map: typeof doc) => map.transfers.map((t) => (t.kind === "blob" ? t.stations : []));
    const pair = joinInBlob(doc, a.id, b.id);

    it("makes a blob, adds to it from either side, and makes two into one", () => {
        expect(stationsOf(pair)).toEqual([[a.id, b.id]]);
        const { id } = pair.transfers[0];
        expect(joinInBlob(pair, b.id, c.id).transfers).toEqual([{ id, kind: "blob", stations: [a.id, b.id, c.id] }]);
        expect(joinInBlob(pair, c.id, b.id).transfers[0]).toMatchObject({ id, stations: [c.id, a.id, b.id] });
        const two = joinInBlob(pair, c.id, d.id);
        expect(stationsOf(two)).toEqual([
            [a.id, b.id],
            [c.id, d.id],
        ]);
        expect(joinInBlob(two, a.id, d.id).transfers).toEqual([
            { id, kind: "blob", stations: [a.id, b.id, c.id, d.id] },
        ]);
    });

    it("refuses stations in the same blob, the same station and missing ones", () => {
        expect(joinInBlob(pair, b.id, a.id)).toBe(pair);
        expect(joinInBlob(doc, a.id, a.id)).toBe(doc);
        expect(joinInBlob(doc, a.id, "missing")).toBe(doc);
    });

    it("leaves room for other transfers at the same bullets, drawn beneath it", () => {
        const thin = createTransfer(a.bullets[0].id, b.bullets[0].id, { axis: "horizontal", offset: 0 });
        const both = addTransfer(pair, thin);
        expect(both.transfers).toHaveLength(2);
        expect(transferDrawOrder(both)).toEqual([thin, pair.transfers[0]]);
        expect(transferAt(both, p(1.5, 0))).toBe(pair.transfers[0]);
        expect(stationTransfers(both, a.id)).toHaveLength(2);
        expect(addBranch(pair, pair.transfers[0].id, c.bullets[0].id)).toBe(pair);
    });

    it("is picked anywhere on it", () => {
        const edge = (U_PX / 2 + 8) / CELL_PX;
        expect(transferAt(pair, p(1.5, -edge))).toBe(pair.transfers[0]);
        expect(transferAt(pair, p(1.5, -edge - 0.1))).toBeUndefined();
    });

    it("loses deleted stations, and goes with the last but one, but keeps ones that lose a bullet", () => {
        const three = joinInBlob(pair, a.id, c.id);
        expect(stationsOf(deleteStation(three, b.id))).toEqual([[a.id, c.id]]);
        expect(deleteStation(pair, b.id).transfers).toEqual([]);
        const without = deleteBullet(pair, a.bullets[0].id)!;
        expect(without.transfers).toEqual(pair.transfers);
        expect(transferPath(without, without.transfers[0])).toMatchObject({ kind: "blob" });
    });
});
