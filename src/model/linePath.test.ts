import { describe, expect, it } from "vitest";
import {
    isSnapped,
    reverseShape,
    sharpTurns,
    snapEnd,
    STRAIGHT,
    straightLegs,
    traceLine,
    traceLines,
    type LineShape,
} from "./linePath";

const HORIZONTAL: LineShape = { kind: "turn", first: "horizontal" };
const VERTICAL: LineShape = { kind: "turn", first: "vertical" };
const origin = { x: 0, y: 0 };

/** The center of an arc, which its start, corner and end make a square with. */
function center({ arc }: ReturnType<typeof traceLine>) {
    const { start, end, corner } = arc!;
    return { x: start.x + end.x - corner.x, y: start.y + end.y - corner.y };
}

describe("snapEnd", () => {
    it("keeps an end already at a multiple of 45 degrees, in every direction", () => {
        const from = { x: 2, y: -1 };
        for (const [x, y] of [
            [1, 0],
            [1, 1],
            [0, 1],
            [-1, 1],
            [-1, 0],
            [-1, -1],
            [0, -1],
            [1, -1],
        ]) {
            const to = { x: from.x + 3 * x, y: from.y + 3 * y };
            const end = snapEnd(from, to);
            expect(end.x).toBeCloseTo(to.x);
            expect(end.y).toBeCloseTo(to.y);
        }
    });

    it("goes to the nearest point at the nearest angle, changing over at 22.5 degrees", () => {
        expect(snapEnd(origin, { x: 10, y: 4 })).toEqual({ x: 10, y: 0 });
        expect(snapEnd(origin, { x: 10, y: 5 })).toEqual({ x: 7.5, y: 7.5 });
        expect(snapEnd(origin, { x: -1, y: -8 })).toEqual({ x: 0, y: -8 });
    });

    it("stays at the start if the pointer is on it", () => {
        expect(snapEnd(origin, origin)).toEqual(origin);
    });
});

describe("isSnapped", () => {
    it("is for rows, columns and diagonals only", () => {
        expect(isSnapped(origin, { x: 3, y: 0 })).toBe(true);
        expect(isSnapped(origin, { x: 0, y: -3 })).toBe(true);
        expect(isSnapped(origin, { x: -3, y: 3 })).toBe(true);
        expect(isSnapped(origin, { x: 3, y: 2 })).toBe(false);
    });
});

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

describe("45-degree turns", () => {
    const STRAIGHT_FIRST: LineShape = { kind: "turn45", first: "straight" };
    const DIAGONAL_FIRST: LineShape = { kind: "turn45", first: "diagonal" };
    /** How far from the corner an arc of radius 1 starts and ends. */
    const REACH = Math.SQRT2 - 1;
    const near = ({ x, y }: { x: number; y: number }) => ({
        x: expect.closeTo(x) as number,
        y: expect.closeTo(y) as number,
    });

    it("goes diagonally all of the shorter way, before or after the straight leg", () => {
        const corner = (x: number, y: number, shape: LineShape) =>
            traceLine({ from: origin, to: { x, y } }, shape).arc!.corner;
        expect(corner(5, -2, STRAIGHT_FIRST)).toEqual({ x: 3, y: 0 });
        expect(corner(5, -2, DIAGONAL_FIRST)).toEqual({ x: 2, y: -2 });
        expect(corner(-2, 5, STRAIGHT_FIRST)).toEqual({ x: 0, y: 3 });
        expect(corner(-2, 5, DIAGONAL_FIRST)).toEqual({ x: -2, y: 2 });
    });

    it("turns with an eighth of a circle that meets both legs", () => {
        const { arc } = traceLine({ from: origin, to: { x: 5, y: -2 } }, STRAIGHT_FIRST);
        const side = REACH * Math.SQRT1_2;
        expect(arc).toMatchObject({ radius: 1, clockwise: false });
        expect(arc!.start).toEqual(near({ x: 3 - REACH, y: 0 }));
        expect(arc!.end).toEqual(near({ x: 3 + side, y: -side }));
        // Both ends are one radius from the center, straight up from where the arc starts.
        expect(Math.hypot(arc!.end.x - arc!.start.x, arc!.end.y + 1)).toBeCloseTo(1);
    });

    it("has no arc along a row, column or diagonal", () => {
        for (const to of [
            { x: 4, y: 0 },
            { x: 0, y: 4 },
            { x: 4, y: -4 },
        ]) {
            expect(traceLine({ from: origin, to }, STRAIGHT_FIRST).arc).toBeNull();
        }
    });

    it("turns no wider than its shorter leg", () => {
        const { arc } = traceLine({ from: origin, to: { x: 5, y: 1 } }, STRAIGHT_FIRST, 99);
        expect(arc!.radius).toBeCloseTo(Math.SQRT2 / REACH);
        expect(arc!.end).toEqual(near({ x: 5, y: 1 }));
    });

    it("takes the same way from the other end", () => {
        const [from, to] = [origin, { x: 5, y: -2 }];
        const there = traceLine({ from, to }, STRAIGHT_FIRST).arc!;
        const back = traceLine({ from: to, to: from }, reverseShape(STRAIGHT_FIRST)).arc!;
        expect(back.corner).toEqual(there.corner);
        expect(back.start).toEqual(near(there.end));
        expect(back.end).toEqual(near(there.start));
        expect(back.clockwise).toBe(!there.clockwise);
    });

    it("turns lines side by side around the same center, whichever end they start at", () => {
        // From a column of bullets to a diagonal station, whose slots are one cell apart.
        const ends = (k: number) => ({
            from: { x: 0, y: k },
            to: { x: 10 + k * Math.SQRT1_2, y: -5 + k * Math.SQRT1_2 },
        });
        const outer = { ends: { from: ends(1).to, to: ends(1).from }, shape: DIAGONAL_FIRST };
        const paths = traceLines([outer, { ends: ends(0), shape: STRAIGHT_FIRST }]);
        expect(paths.map((p) => p.arc!.radius)).toEqual([2, 1]);
        // The arcs start at the same x, straight below their center.
        expect(paths[0].arc!.end.x).toBeCloseTo(paths[1].arc!.start.x);
    });

    it("does not nest in a 90-degree turn", () => {
        const right = { ends: { from: { x: 0, y: 0 }, to: { x: 4, y: 4 } }, shape: HORIZONTAL };
        const around = { ends: { from: { x: 0, y: -1 }, to: { x: 9, y: 3 } }, shape: STRAIGHT_FIRST };
        expect(traceLines([right, around]).map((p) => p.arc!.radius)).toEqual([1, 1]);
    });
});

describe("90-degree turns with diagonal legs", () => {
    const FALLING: LineShape = { kind: "turn", first: "falling" };
    const RISING: LineShape = { kind: "turn", first: "rising" };
    const near = ({ x, y }: { x: number; y: number }) => ({
        x: expect.closeTo(x) as number,
        y: expect.closeTo(y) as number,
    });

    it("goes along one diagonal and then the other, also between ends in a row or column", () => {
        const corner = (x: number, y: number, shape: LineShape) =>
            traceLine({ from: origin, to: { x, y } }, shape).arc!.corner;
        expect(corner(6, 2, FALLING)).toEqual({ x: 4, y: 4 });
        expect(corner(6, 2, RISING)).toEqual({ x: 2, y: -2 });
        expect(corner(-2, 6, FALLING)).toEqual({ x: 2, y: 2 });
        expect(corner(6, 0, FALLING)).toEqual({ x: 3, y: 3 });
        expect(corner(0, 6, RISING)).toEqual({ x: -3, y: 3 });
    });

    it("turns with a quarter circle that meets both legs", () => {
        const arc = traceLine({ from: origin, to: { x: 6, y: 0 } }, FALLING).arc!;
        expect(arc.radius).toBeCloseTo(1);
        expect(arc.clockwise).toBe(false);
        expect(arc.start).toEqual(near({ x: 3 - Math.SQRT1_2, y: 3 - Math.SQRT1_2 }));
        expect(arc.end).toEqual(near({ x: 3 + Math.SQRT1_2, y: 3 - Math.SQRT1_2 }));
    });

    it("has no arc along a diagonal", () => {
        expect(traceLine({ from: origin, to: { x: 4, y: -4 } }, FALLING).arc).toBeNull();
        expect(traceLine({ from: origin, to: { x: 4, y: 4 } }, FALLING).arc).toBeNull();
    });

    it("takes the same way from the other end", () => {
        const [from, to] = [origin, { x: 6, y: 2 }];
        const there = traceLine({ from, to }, FALLING).arc!;
        const back = traceLine({ from: to, to: from }, reverseShape(FALLING)).arc!;
        expect(back.corner).toEqual(near(there.corner));
        expect(back.start).toEqual(near(there.end));
        expect(back.clockwise).toBe(!there.clockwise);
    });

    it("turns lines side by side around the same center", () => {
        const line = (k: number) => ({
            ends: {
                from: { x: -k * Math.SQRT1_2, y: k * Math.SQRT1_2 },
                to: { x: 8 + k * Math.SQRT1_2, y: k * Math.SQRT1_2 },
            },
            shape: FALLING,
        });
        const paths = traceLines([line(1), line(0)]);
        expect(paths[0].arc!.radius).toBeCloseTo(2);
        expect(paths[1].arc!.radius).toBeCloseTo(1);
        expect(center(paths[0])).toEqual(near(center(paths[1])));
    });
});

describe("135-degree turns", () => {
    const SHARP: LineShape = { kind: "turn135", first: "falling", last: "vertical" };
    const near = ({ x, y }: { x: number; y: number }) => ({
        x: expect.closeTo(x) as number,
        y: expect.closeTo(y) as number,
    });

    it("goes past the end and doubles back, as the A does from Broad Channel to Beach 67 St", () => {
        const to = { x: 8, y: 3 };
        const arc = traceLine({ from: origin, to }, SHARP).arc!;
        expect(arc).toMatchObject({ corner: { x: 8, y: 8 }, radius: 1.75, clockwise: false });
        // The center is one radius left of the vertical leg, level with the arc's end.
        const middle = { x: 8 - 1.75, y: arc.end.y };
        expect(arc.end.x).toBeCloseTo(8);
        expect(Math.hypot(arc.start.x - middle.x, arc.start.y - middle.y)).toBeCloseTo(1.75);
        expect(arc.start.x).toBeCloseTo(arc.start.y);
        expect(arc.end.y).toBeGreaterThan(to.y);
    });

    it("turns no wider than its shorter leg", () => {
        const arc = traceLine({ from: origin, to: { x: 8, y: 6 } }, SHARP).arc!;
        expect(arc.radius).toBeCloseTo(2 / (1 + Math.SQRT2));
        expect(arc.end).toEqual(near({ x: 8, y: 6 }));
    });

    it("has no arc along either of its legs", () => {
        expect(traceLine({ from: origin, to: { x: 4, y: 4 } }, SHARP).arc).toBeNull();
        expect(traceLine({ from: origin, to: { x: 0, y: -4 } }, SHARP).arc).toBeNull();
        expect(traceLine({ from: origin, to: { x: 4, y: 0 } }, SHARP).arc).not.toBeNull();
    });

    it("takes the same way from the other end", () => {
        const [from, to] = [origin, { x: 8, y: 3 }];
        const there = traceLine({ from, to }, SHARP).arc!;
        const back = traceLine({ from: to, to: from }, reverseShape(SHARP)).arc!;
        expect(back.corner).toEqual(near(there.corner));
        expect(back.start).toEqual(near(there.end));
        expect(back.end).toEqual(near(there.start));
        expect(back.clockwise).toBe(true);
    });

    it("turns lines side by side around the same center", () => {
        // One cell farther out from both legs.
        const line = (k: number) => ({
            ends: { from: { x: -k * Math.SQRT1_2, y: k * Math.SQRT1_2 }, to: { x: 12 + k, y: 2 } },
            shape: SHARP,
        });
        const paths = traceLines([line(1), line(0)]);
        expect(paths.map((p) => p.arc!.radius)).toEqual([2.75, 1.75]);
        expect(paths[0].arc!.end.y).toBeCloseTo(paths[1].arc!.end.y);
    });

    it("lists every sharp way between two positions, shortest first", () => {
        for (const to of [
            { x: 8, y: 3 },
            { x: -3, y: 8 },
        ]) {
            const turns = sharpTurns(origin, to);
            expect(turns).toHaveLength(6);
            const lengths = turns.map((shape) => {
                const { corner, start, end } = traceLine({ from: origin, to }, shape).arc!;
                const [a, b] = [start, end].map((p) => ({ x: p.x - corner.x, y: p.y - corner.y }));
                // The legs are 45 degrees apart.
                expect((a.x * b.x + a.y * b.y) / Math.hypot(a.x, a.y) / Math.hypot(b.x, b.y)).toBeCloseTo(Math.SQRT1_2);
                return Math.hypot(corner.x, corner.y) + Math.hypot(to.x - corner.x, to.y - corner.y);
            });
            for (const [i, length] of lengths.slice(1).entries()) expect(length).toBeGreaterThan(lengths[i] - 1e-6);
        }
        expect(sharpTurns(origin, { x: 5, y: 0 })).toHaveLength(4);
        expect(sharpTurns(origin, { x: 5, y: 5 })).toHaveLength(4);
        expect(sharpTurns(origin, origin)).toEqual([]);
    });
});
