import { describe, expect, it } from "vitest";
import { createBulletAppearance } from "./bullet";
import { createMapDocument, deleteBullet, deleteLine, deleteStation } from "./document";
import { addLine, createLine } from "./line";
import { bulletPositions, createStation } from "./station";

describe("deleteStation", () => {
    const [north, middle, south] = [0, 3, 6].map((y) =>
        createStation({ name: `${y}`, point: { x: -2, y } }, [
            createBulletAppearance({ x: 0, y }, "A"),
            createBulletAppearance({ x: 1, y }, "C"),
        ]),
    );
    const [a, c] = [0, 1].map((i) => [north, middle, south].map((s) => s.bullets[i]));
    let map = createMapDocument([north, middle, south]);
    for (const line of [createLine(a[0], a[2]), createLine(c[0], c[1])]) map = addLine(map, line);

    it("deletes the station and every line at its bullets, whichever end they are", () => {
        expect(map.lines).toHaveLength(3);
        const out = deleteStation(map, north.id);
        expect(out.stations).toEqual([middle, south]);
        expect(out.lines).toEqual(map.lines.filter((l) => l.from === a[1].id));
        expect(out.lines).toHaveLength(1);
        expect(deleteStation(map, middle.id).lines).toEqual([]);
    });

    it("leaves the document alone when there is no such station", () => {
        expect(deleteStation(map, "missing")).toBe(map);
    });
});

/** A station with a bullet in each of the given slots, anchored at the first unless told otherwise. */
const stationAt = (points: [number, number][], anchor?: [number, number]) =>
    createStation(
        { name: "Station", point: { x: -2, y: 0 } },
        points.map(([x, y]) => createBulletAppearance({ x, y }, "A")),
        undefined,
        anchor && { x: anchor[0], y: anchor[1] },
    );

describe("deleteLine", () => {
    const [s, t] = [stationAt([[0, 0]]), stationAt([[0, 3]])];
    const line = createLine(s.bullets[0], t.bullets[0]);
    const map = addLine(createMapDocument([s, t]), line);

    it("deletes only the line", () => {
        expect(deleteLine(map, line.id)).toEqual({ ...map, lines: [] });
    });

    it("leaves the document alone when there is no such line", () => {
        expect(deleteLine(map, "missing")).toBe(map);
    });
});

describe("deleteBullet", () => {
    it("deletes the bullet and the lines at it, whichever end it is", () => {
        const s = stationAt([
            [0, 0],
            [1, 0],
        ]);
        const [north, south] = [stationAt([[0, -3]]), stationAt([[0, 3]])];
        const other = stationAt([[1, 3]]);
        let map = createMapDocument([s, north, south, other]);
        const kept = createLine(s.bullets[1], other.bullets[0]);
        for (const line of [
            createLine(north.bullets[0], s.bullets[0]),
            createLine(s.bullets[0], south.bullets[0]),
            kept,
        ]) {
            map = addLine(map, line);
        }
        expect(map.lines).toHaveLength(3);
        const out = deleteBullet(map, s.bullets[0].id);
        expect(out?.lines).toEqual([kept]);
        // The anchor stays in the slot the bullet left.
        expect(out?.stations).toEqual([{ ...s, bullets: [s.bullets[1]] }, north, south, other]);
    });

    it("keeps a station's only bullet", () => {
        const s = stationAt([[0, 0]]);
        expect(deleteBullet(createMapDocument([s]), s.bullets[0].id)).toBeNull();
    });

    it("keeps a corner that the rest of the station needs", () => {
        const s = stationAt([
            [0, 0],
            [1, 0],
            [2, 0],
            [0, 1],
        ]);
        const map = createMapDocument([s]);
        expect(deleteBullet(map, s.bullets[0].id)).toBeNull();
        expect(deleteBullet(map, s.bullets[2].id)?.stations[0].bullets).toHaveLength(3);
    });

    it("moves the anchor to another bullet when it has no place in the new shape", () => {
        const s = stationAt([
            [0, 0],
            [1, 0],
            [0, 1],
        ]);
        const [out] = deleteBullet(createMapDocument([s]), s.bullets[0].id)?.stations ?? [];
        expect(out).toEqual({ ...s, anchor: { x: 1, y: 0 }, bullets: s.bullets.slice(1) });
    });

    it("puts the new anchor on the cell nearest to where its bullet was drawn", () => {
        const s = stationAt([
            [0, 0],
            [5, 5],
            [-5, 5],
        ]);
        const [out] = deleteBullet(createMapDocument([s]), s.bullets[0].id)?.stations ?? [];
        // The slot (5, 5) of a diagonal station is drawn at about (3.5, 3.5).
        expect(out.anchor).toEqual({ x: 4, y: 4 });
        expect(bulletPositions(out)).toEqual([
            { x: 4, y: 4 },
            { x: -6, y: 4 },
        ]);
    });

    it("keeps a bullet when the others would then overlap another station's", () => {
        const s = stationAt([
            [0, 0],
            [1, 0],
            [0, 1],
        ]);
        // Without the corner, the bullet at (0, 1) is pulled in to about (0.3, 0.7).
        const near = stationAt([[1, 1]]);
        expect(deleteBullet(createMapDocument([s, near]), s.bullets[0].id)).toBeNull();
    });

    it("leaves the document alone when there is no such bullet", () => {
        const map = createMapDocument([stationAt([[0, 0]])]);
        expect(deleteBullet(map, "missing")).toBe(map);
    });
});
