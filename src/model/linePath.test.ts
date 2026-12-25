import { describe, expect, it } from "vitest";
import { reverseShape, STRAIGHT, straightLegs, traceLine, traceLines, type LineShape } from "./linePath";

const HORIZONTAL: LineShape = { kind: "turn", first: "horizontal" };
const VERTICAL: LineShape = { kind: "turn", first: "vertical" };
const origin = { x: 0, y: 0 };

/** The center of an arc, which its start, corner and end make a square with. */
function center({ arc }: ReturnType<typeof traceLine>) {
    const { start, end, corner } = arc!;
    return { x: start.x + end.x - corner.x, y: start.y + end.y - corner.y };
}

describe("traceLine", () => {
    it("has no arc in a straight line, or a turn along a row or column", () => {
        const to = { x: 3, y: 2 };
        expect(traceLine({ from: origin, to }, STRAIGHT)).toEqual({ from: origin, to, arc: null });
        expect(traceLine({ from: origin, to: { x: 3, y: 0 } }, VERTICAL).arc).toBeNull();
        expect(traceLine({ from: origin, to: { x: 1e-9, y: 3 } }, HORIZONTAL).arc).toBeNull();
    });

    it("turns between diagonal neighbors at radius 1, either way", () => {
        const ends = { from: { x: 0, y: -1 }, to: { x: 1, y: 0 } };
        expect(traceLine(ends, HORIZONTAL).arc).toEqual({
            start: ends.from,
            end: ends.to,
            corner: { x: 1, y: -1 },
            radius: 1,
            clockwise: true,
        });
        expect(traceLine(ends, VERTICAL).arc).toEqual({
            start: ends.from,
            end: ends.to,
            corner: { x: 0, y: 0 },
            radius: 1,
            clockwise: false,
        });
    });

    it("turns the same way in every quarter of a clockwise ring", () => {
        const [n, e, s, w] = [
            { x: 0, y: -2 },
            { x: 2, y: 0 },
            { x: 0, y: 2 },
            { x: -2, y: 0 },
        ];
        const ring = [
            traceLine({ from: n, to: e }, HORIZONTAL, 2),
            traceLine({ from: e, to: s }, VERTICAL, 2),
            traceLine({ from: s, to: w }, HORIZONTAL, 2),
            traceLine({ from: w, to: n }, VERTICAL, 2),
        ];
        for (const path of ring) {
            expect(path.arc).toMatchObject({ radius: 2, clockwise: true });
            expect(center(path)).toEqual(origin);
        }
    });

    it("is as tight as it can be, with a straight leg on both sides", () => {
        const ends = { from: origin, to: { x: 5, y: 4 } };
        expect(traceLine(ends, HORIZONTAL).arc).toMatchObject({
            radius: 1,
            start: { x: 4, y: 0 },
            end: { x: 5, y: 1 },
        });
        expect(traceLine(ends, HORIZONTAL, 9).arc!.radius).toBe(4);
        expect(traceLine({ from: origin, to: { x: 5, y: 0.5 } }, HORIZONTAL).arc!.radius).toBe(0.5);
    });
});

describe("traceLines", () => {
    /** The kth line of a bundle: stacked in a column at one end and a row at the other, both far from the turn. */
    const nested = (k: number) => ({ ends: { from: { x: 0, y: -k }, to: { x: k + 4, y: 3 } }, shape: HORIZONTAL });
    const radii = (lines: Parameters<typeof traceLines>[0]) => traceLines(lines).map((p) => p.arc?.radius);

    it("turns lines side by side around the same center, the innermost as tight as it can", () => {
        const paths = traceLines([nested(3), nested(1), nested(2)]);
        expect(paths.map((p) => p.arc!.radius)).toEqual([3, 1, 2]);
        for (const path of paths) expect(center(path)).toEqual({ x: 4, y: 0 });
    });

    it("goes by where a line runs, not which end it starts at", () => {
        const { ends, shape } = nested(1);
        const back = { ends: { from: ends.to, to: ends.from }, shape: reverseShape(shape) };
        expect(radii([back, nested(2)])).toEqual([1, 2]);
    });

    it("leaves alone turns that are farther apart, face another way, or are straight", () => {
        expect(radii([nested(1), nested(3)])).toEqual([1, 1]);
        const ends = { from: { x: 5, y: -1 }, to: { x: 9, y: 3 } };
        expect(radii([nested(1), nested(2), { ends, shape: VERTICAL }])).toEqual([1, 2, 1]);
        expect(radii([{ ...nested(1), shape: STRAIGHT }, nested(2)])).toEqual([undefined, 1]);
    });

    it("gives lines that share a corner the same radius", () => {
        const longer = { ends: { from: { x: -3, y: -2 }, to: { x: 6, y: 8 } }, shape: HORIZONTAL };
        expect(radii([nested(1), nested(2), longer])).toEqual([1, 2, 2]);
    });

    it("never turns wider than fits", () => {
        // The outer one starts a cell before its corner, so it cannot go around the inner one.
        const short = { ends: { from: { x: 5, y: -2 }, to: { x: 6, y: 3 } }, shape: HORIZONTAL };
        expect(radii([nested(1), short, nested(3)])).toEqual([1, 1, 2]);
    });

    it("nests turns off the grid", () => {
        const off = (k: number) => ({
            ends: { from: { x: 0, y: -k * Math.SQRT1_2 }, to: { x: 4 + k * Math.SQRT1_2, y: 3 } },
            shape: HORIZONTAL,
        });
        expect(radii([off(1), off(1 + Math.SQRT2)])).toEqual([1, 2]);
    });
});

describe("reverseShape", () => {
    it("takes the same way from the other end", () => {
        const [from, to] = [origin, { x: 5, y: -2 }];
        for (const shape of [HORIZONTAL, VERTICAL]) {
            const there = traceLine({ from, to }, shape).arc!;
            const back = traceLine({ from: to, to: from }, reverseShape(shape)).arc!;
            expect(back).toEqual({ ...there, start: there.end, end: there.start, clockwise: !there.clockwise });
        }
        expect(reverseShape(STRAIGHT)).toBe(STRAIGHT);
    });
});

describe("straightLegs", () => {
    it("gives the parts before and after the arc that have a length", () => {
        const wide = traceLine({ from: origin, to: { x: 5, y: 2 } }, HORIZONTAL);
        expect(straightLegs(wide)).toEqual([
            { from: origin, to: { x: 4, y: 0 } },
            { from: { x: 5, y: 1 }, to: { x: 5, y: 2 } },
        ]);
        const tall = traceLine({ from: origin, to: { x: 2, y: 5 } }, HORIZONTAL, 2);
        expect(straightLegs(tall)).toEqual([{ from: { x: 2, y: 2 }, to: { x: 2, y: 5 } }]);
        expect(straightLegs(traceLine({ from: origin, to: { x: 1, y: 1 } }, HORIZONTAL))).toEqual([]);
    });
});
