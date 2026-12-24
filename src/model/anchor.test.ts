import { describe, expect, it } from "vitest";
import { moveAnchorTo } from "./anchor";
import { createBulletAppearance } from "./bullet";
import { createMapDocument } from "./document";
import { bulletPositions, createStation, slotPosition } from "./station";

const station = (points: [number, number][], anchor?: { x: number; y: number }) =>
    createStation(
        { name: "S", point: { x: 0, y: 9 } },
        points.map(([x, y]) => createBulletAppearance({ x, y }, "")),
        undefined,
        anchor,
    );

const move = (s: ReturnType<typeof station>, x: number, y: number) =>
    moveAnchorTo(createMapDocument([s]), s.id, { x, y })?.stations[0];

describe("moveAnchorTo", () => {
    it("leaves the bullets of a horizontal station where they are", () => {
        const row = station([
            [0, 0],
            [1, 0],
        ]);
        const out = move(row, 3.2, 0.1);
        expect(out?.anchor).toEqual({ x: 3, y: 0 });
        expect(out?.bullets).toEqual(row.bullets);
    });

    it("puts a diagonal station's new anchor on the nearest cell, shifting it less than a cell", () => {
        const diagonal = station([
            [0, 0],
            [1, -1],
            [2, -2],
        ]);
        const before = bulletPositions(diagonal);
        const out = move(diagonal, before[2].x, before[2].y)!;
        expect(out.anchor).toEqual({ x: 1, y: -1 });
        expect(slotPosition(out, out.bullets[2].point)).toEqual({ x: 1, y: -1 });
        const after = bulletPositions(out);
        for (const [i, p] of after.entries()) {
            expect(Math.hypot(p.x - before[i].x, p.y - before[i].y)).toBeLessThan(1);
            if (i > 0) expect(Math.hypot(p.x - after[i - 1].x, p.y - after[i - 1].y)).toBeCloseTo(1);
        }
    });

    it("goes back to where it was", () => {
        const diagonal = station([
            [0, 0],
            [1, -1],
            [2, -2],
        ]);
        const out = move(diagonal, Math.SQRT2, -Math.SQRT2)!;
        const first = bulletPositions(out)[0];
        expect(move(out, first.x, first.y)).toEqual(diagonal);
    });

    it("anchors a lone bullet to a track it is not on", () => {
        const out = move(station([[0, 0]]), -Math.SQRT2, Math.SQRT2)!;
        expect(out.anchor).toEqual({ x: -1, y: 1 });
        expect(out.bullets[0].point).toEqual({ x: 1, y: -1 });
    });

    it("refuses a spot off the station's line", () => {
        const row = station([
            [0, 0],
            [1, 0],
        ]);
        expect(move(row, 0, 2)).toBeUndefined();
    });
});
