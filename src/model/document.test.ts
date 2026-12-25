import { describe, expect, it } from "vitest";
import { createBulletAppearance } from "./bullet";
import { createMapDocument, deleteStation } from "./document";
import { addLine, createLine } from "./line";
import { createStation } from "./station";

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
