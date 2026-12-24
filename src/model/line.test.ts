import { describe, expect, it } from "vitest";
import { createBulletAppearance } from "./bullet";
import { createMapDocument } from "./document";
import { elementExists } from "./elementRef";
import { addLine, bulletAt, canConnect, createLine, joinedLines, lineEnds, recolorLine, type Line } from "./line";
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
        expect(canConnect(doc, a, a)).toBe(false);
        expect(canConnect(joined, a, a2)).toBe(false);
        expect(canConnect(joined, a2, a)).toBe(false);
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

describe("bulletAt", () => {
    it("finds the bullet under a position", () => {
        expect(bulletAt(doc, { x: 0.9, y: 0.2 })).toBe(c);
        expect(bulletAt(doc, { x: 0.4, y: 0.4 })).toBeUndefined();
    });
});

describe("joinedLines", () => {
    it("groups lines that meet, even through a later line", () => {
        const line = (from: string, to: string): Line => ({ id: from + to, color: "#000000", from, to });
        const [ab, xy, cd, bc] = [line("a", "b"), line("x", "y"), line("c", "d"), line("b", "c")];
        expect(joinedLines([ab, xy, cd, bc])).toEqual([[ab, cd, bc], [xy]]);
    });
});
