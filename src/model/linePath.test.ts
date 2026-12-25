import { describe, expect, it } from "vitest";
import { reverseShape, STRAIGHT, straightLegs, traceLine, type LineShape } from "./linePath";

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
            traceLine({ from: n, to: e }, HORIZONTAL),
            traceLine({ from: e, to: s }, VERTICAL),
            traceLine({ from: s, to: w }, HORIZONTAL),
            traceLine({ from: w, to: n }, VERTICAL),
        ];
        for (const path of ring) {
            expect(path.arc).toMatchObject({ radius: 2, clockwise: true });
            expect(center(path)).toEqual(origin);
        }
    });

    it("turns parallel lines around the same center", () => {
        // Stacked in a column at one end and a row at the other, which is 4 farther across than down.
        const paths = [1, 2, 3].map((k) => traceLine({ from: { x: 0, y: -k }, to: { x: k + 4, y: 0 } }, HORIZONTAL));
        expect(paths.map((p) => p.arc!.radius)).toEqual([1, 2, 3]);
        for (const path of paths) expect(center(path)).toEqual({ x: 4, y: 0 });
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
        expect(straightLegs(wide)).toEqual([{ from: origin, to: { x: 3, y: 0 } }]);
        const tall = traceLine({ from: origin, to: { x: 2, y: 5 } }, HORIZONTAL);
        expect(straightLegs(tall)).toEqual([{ from: { x: 2, y: 2 }, to: { x: 2, y: 5 } }]);
        expect(straightLegs(traceLine({ from: origin, to: { x: 2, y: 2 } }, HORIZONTAL))).toEqual([]);
    });
});
