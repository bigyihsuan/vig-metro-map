import { describe, expect, it } from "vitest";
import { createBulletAppearance } from "./bullet";
import { createMapDocument, type MapDocument } from "./document";
import { replaceBullet } from "./elementRef";
import { addLine, createLine, setLineStyle } from "./line";
import { STRAIGHT, type LineShape } from "./linePath";
import {
    addBigBullet,
    addService,
    bigBulletAt,
    canPlaceBigBullet,
    createNewService,
    createService,
    deleteBigBullet,
    deleteService,
    drawServiceLine,
    editService,
    getService,
    moveBigBullet,
} from "./service";
import { createStation } from "./station";

const BLUE = "#007ec5";
const ORANGE = "#f18402";
const A = createService("A", BLUE, "Eighth Avenue Express");
const C = createService("C", ORANGE);

/** A map of single-bullet stations in a row, two cells apart, with these symbols. */
const row = (...symbols: string[]) =>
    createMapDocument(
        symbols.map((symbol, i) =>
            createStation({ name: `${i}`, point: { x: i * 2, y: 1 } }, [
                createBulletAppearance({ x: i * 2, y: 0 }, symbol),
            ]),
        ),
        [],
        [A, C],
    );
const bullets = (d: MapDocument) => d.stations.flatMap((s) => s.bullets);
const symbols = (d: MapDocument) => bullets(d).map((b) => b.symbol);
const bulletShapes = (d: MapDocument) => bullets(d).map((b) => b.shape);
/** Each line's ends, as bullet indexes, and its color. */
const lines = (d: MapDocument) => {
    const ids = bullets(d).map((b) => b.id);
    return d.lines.map((l) => [ids.indexOf(l.from), ids.indexOf(l.to), l.color]);
};
const draw = (d: MapDocument, service: typeof A, from: number, to: number) =>
    drawServiceLine(d, service, bullets(d)[from].id, bullets(d)[to].id);

describe("adding a service", () => {
    it("starts with a symbol that no service or bullet has", () => {
        const map = row("1", "3", "");
        const first = createNewService(map);
        expect(first).toMatchObject({ symbol: "2", color: "#000000", name: "", bigBullets: [], lineStyle: "solid" });
        const added = addService(map, first);
        expect(added.services).toEqual([A, C, first]);
        expect(createNewService(added).symbol).toBe("4");
    });

    it("goes on to two characters when single ones run out", () => {
        const all = [..."123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ"];
        expect(createNewService(row(...all)).symbol).toBe("11");
    });

    it("allows a symbol that is taken, but not the same service twice", () => {
        const map = row("");
        const other = createService("A", ORANGE);
        expect(addService(map, other).services).toEqual([A, C, other]);
        expect(addService(map, A)).toBe(map);
    });
});

describe("drawServiceLine", () => {
    it("adds a line in the service's color and overwrites its bullets' symbols, not their colors", () => {
        const out = draw(row("", "C", ""), A, 0, 1);
        expect(symbols(out)).toEqual(["A", "A", ""]);
        expect(lines(out)).toEqual([[0, 1, BLUE]]);
        expect(bullets(out)[0].color).toBe(bullets(row(""))[0].color);
    });

    it("overwrites every bullet it is drawn over, and is divided there", () => {
        const out = draw(row("", "", "C", "A", "", ""), A, 0, 4);
        expect(symbols(out)).toEqual(["A", "A", "A", "A", "A", ""]);
        expect(lines(out)).toEqual([
            [0, 1, BLUE],
            [1, 2, BLUE],
            [2, 3, BLUE],
            [3, 4, BLUE],
        ]);
    });

    it("leaves bullets off its way alone", () => {
        const map = row("", "", "");
        const off = createStation({ name: "off", point: { x: 2, y: 3 } }, [createBulletAppearance({ x: 2, y: 1 }, "")]);
        const out = draw({ ...map, stations: [map.stations[0], off, map.stations[2]] }, A, 0, 2);
        expect(symbols(out)).toEqual(["A", "", "A"]);
        expect(lines(out)).toEqual([[0, 2, BLUE]]);
    });

    it("divides a line of the service at a bullet that joins it", () => {
        const map = row("A", "", "A");
        const express = addLine(map, { ...createLine(bullets(map)[0], bullets(map)[2]), color: BLUE });
        expect(lines(express)).toEqual([[0, 2, BLUE]]);
        expect(lines(draw(express, A, 0, 1))).toEqual([
            [0, 1, BLUE],
            [1, 2, BLUE],
        ]);
    });

    it("takes over a line of another service", () => {
        const out = draw(draw(row("", ""), A, 0, 1), C, 0, 1);
        expect(symbols(out)).toEqual(["C", "C"]);
        expect(lines(out)).toEqual([[0, 1, ORANGE]]);
    });

    it("draws in the service's line style, also over lines already there", () => {
        const styles = (d: MapDocument) => d.lines.map((l) => l.lineStyle);
        const striped = { ...A, lineStyle: "striped" as const };
        const solid = draw(row("", "", ""), A, 0, 1);
        expect(styles(solid)).toEqual(["solid"]);
        expect(styles(draw(solid, striped, 0, 2))).toEqual(["striped", "striped"]);
    });

    it("gives its bullet shape to bullets that become the service's, not to those that were", () => {
        const diamond = { ...A, bulletShape: "diamond" as const };
        const map = { ...row("", "A", "C", ""), services: [diamond, C] };
        const out = draw(map, diamond, 0, 2);
        expect(symbols(out)).toEqual(["A", "A", "A", ""]);
        expect(bulletShapes(out)).toEqual(["diamond", "circle", "diamond", "circle"]);
    });

    it("leaves the document alone where the service already runs, or between a bullet and itself or none", () => {
        const map = draw(row("", ""), A, 0, 1);
        expect(draw(map, A, 1, 0)).toBe(map);
        expect(draw(map, C, 0, 0)).toBe(map);
        expect(drawServiceLine(map, C, bullets(map)[0].id, "missing")).toBe(map);
    });
});

describe("drawing turns", () => {
    const HORIZONTAL: LineShape = { kind: "turn", first: "horizontal" };
    const VERTICAL: LineShape = { kind: "turn", first: "vertical" };
    const at = (x: number, y: number) =>
        createStation({ name: `${x},${y}`, point: { x, y: y + 1 } }, [createBulletAppearance({ x, y }, "")]);
    // From (0, 0) to (5, 2), a turn that starts horizontally is straight up to (4, 0).
    const map = createMapDocument([at(0, 0), at(5, 2), at(2, 0), at(1, 1)], [], [A, C]);
    const drawTurn = (d: MapDocument, shape: LineShape, from = 0, to = 1, service = A) =>
        drawServiceLine(d, service, bullets(d)[from].id, bullets(d)[to].id, shape);
    const shapes = (d: MapDocument) => d.lines.map((l) => l.shape);

    it("overwrites and divides at the bullets on its straight legs only", () => {
        const out = drawTurn(map, HORIZONTAL);
        expect(symbols(out)).toEqual(["A", "A", "A", ""]);
        expect(lines(out)).toEqual([
            [0, 2, BLUE],
            [2, 1, BLUE],
        ]);
        expect(shapes(out)).toEqual([STRAIGHT, HORIZONTAL]);
    });

    it("reshapes a line that already joins the bullets, keeping it", () => {
        const straight = drawTurn(map, STRAIGHT);
        const turned = drawTurn(straight, VERTICAL);
        expect(turned.lines).toEqual([{ ...straight.lines[0], shape: VERTICAL }]);
        expect(drawTurn(turned, STRAIGHT).lines).toEqual(straight.lines);
        expect(drawTurn(turned, VERTICAL, 0, 1, C).lines).toEqual([
            { ...turned.lines[0], service: C.id, color: ORANGE },
        ]);
    });

    it("leaves the document alone where the service already runs that way, from either end", () => {
        const turned = drawTurn(map, VERTICAL);
        expect(drawTurn(turned, VERTICAL)).toBe(turned);
        // Back along the same way, it starts where it ended: horizontally.
        expect(drawTurn(turned, HORIZONTAL, 1, 0)).toBe(turned);
    });
});

describe("addBigBullet", () => {
    // One bullet, at (0, 0).
    const map = row("");

    it("adds to the service's big bullets only", () => {
        const out = addBigBullet(addBigBullet(map, A.id, { x: 2, y: 0 }), A.id, { x: 5, y: 0 });
        expect(out.services).toEqual([
            {
                ...A,
                bigBullets: [
                    { x: 2, y: 0 },
                    { x: 5, y: 0 },
                ],
            },
            C,
        ]);
        expect(out.stations).toBe(map.stations);
    });

    it("keeps them when the service is edited, and removes them with it", () => {
        const placed = addBigBullet(map, A.id, { x: 2, y: 0 });
        const edited = editService(placed, { ...placed.services[0], symbol: "H", color: ORANGE });
        expect(getService(edited, A.id)?.bigBullets).toEqual([{ x: 2, y: 0 }]);
        expect(deleteService(edited, A.id).services).toEqual([C]);
    });

    it("refuses cells where it would overlap a station's bullet", () => {
        expect(canPlaceBigBullet(map, { x: 1, y: 0 })).toBe(false);
        expect(canPlaceBigBullet(map, { x: 2, y: 0 })).toBe(true);
        expect(addBigBullet(map, A.id, { x: 1, y: 0 })).toBe(map);
    });

    it("refuses cells where it would overlap a big bullet of any service", () => {
        const placed = addBigBullet(map, A.id, { x: 10, y: 0 });
        expect(canPlaceBigBullet(placed, { x: 11, y: 1 })).toBe(false);
        expect(canPlaceBigBullet(placed, { x: 13, y: 0 })).toBe(true);
        expect(addBigBullet(placed, C.id, { x: 11, y: 1 })).toBe(placed);
    });

    it("leaves the document alone when there is no such service", () => {
        expect(addBigBullet(map, "Z", { x: 5, y: 0 })).toBe(map);
    });
});

describe("moving big bullets", () => {
    // One bullet, at (0, 0).
    const map = addBigBullet(addBigBullet(row(""), A.id, { x: 5, y: 0 }), C.id, { x: 10, y: 0 });
    const ref = { service: A.id, point: { x: 5, y: 0 } };

    it("finds the big bullet that covers a position", () => {
        expect(bigBulletAt(map, { x: 5.6, y: 0.6 })).toEqual(ref);
        expect(bigBulletAt(map, { x: 10, y: -0.9 })).toEqual({ service: C.id, point: { x: 10, y: 0 } });
        // In the corner of the square around it, but outside the circle.
        expect(bigBulletAt(map, { x: 6, y: 1 })).toBeUndefined();
    });

    it("moves only that one, even to where it overlaps its old place", () => {
        const out = moveBigBullet(map, ref, { x: 6, y: 0 });
        expect(out?.services).toEqual([{ ...A, bigBullets: [{ x: 6, y: 0 }] }, map.services[1]]);
    });

    it("leaves the document alone when put back where it was", () => {
        expect(moveBigBullet(map, ref, { x: 5, y: 0 })).toBe(map);
    });

    it("refuses to overlap a station's bullet or another big bullet", () => {
        expect(moveBigBullet(map, ref, { x: 1, y: 0 })).toBeNull();
        expect(moveBigBullet(map, ref, { x: 9, y: 1 })).toBeNull();
    });

    it("refuses a missing big bullet", () => {
        expect(moveBigBullet(map, { ...ref, service: C.id }, { x: 5, y: 5 })).toBeNull();
        expect(moveBigBullet(map, { ...ref, service: "Z" }, { x: 5, y: 5 })).toBeNull();
    });
});

describe("deleteBigBullet", () => {
    const map = addBigBullet(addBigBullet(row(""), A.id, { x: 5, y: 0 }), A.id, { x: 10, y: 0 });

    it("removes only that one", () => {
        const out = deleteBigBullet(map, { service: A.id, point: { x: 5, y: 0 } });
        expect(out.services).toEqual([{ ...A, bigBullets: [{ x: 10, y: 0 }] }, C]);
        expect(out.stations).toBe(map.stations);
    });

    it("leaves the document alone when there is no such big bullet", () => {
        expect(deleteBigBullet(map, { service: A.id, point: { x: 6, y: 0 } })).toBe(map);
        expect(deleteBigBullet(map, { service: C.id, point: { x: 5, y: 0 } })).toBe(map);
        expect(deleteBigBullet(map, { service: "Z", point: { x: 5, y: 0 } })).toBe(map);
    });
});

describe("editService", () => {
    const map = draw(draw(row("", "", "", "", "A"), A, 0, 1), C, 2, 3);

    it("changes the name without touching the map", () => {
        const out = editService(map, { ...A, name: "Express" });
        expect(getService(out, A.id)?.name).toBe("Express");
        expect(out.lines).toBe(map.lines);
        expect(out.stations).toBe(map.stations);
    });

    it("recolors only the service's lines", () => {
        expect(lines(editService(map, { ...A, color: "#ffffff" }))).toEqual([
            [0, 1, "#ffffff"],
            [2, 3, ORANGE],
        ]);
    });

    it("restyles all of the service's lines, and only them, when its line style changes", () => {
        const styles = (d: MapDocument) => d.lines.map((l) => l.lineStyle);
        const striped = editService(map, { ...A, lineStyle: "striped" });
        expect(styles(striped)).toEqual(["striped", "solid"]);
        expect(styles(editService(striped, A))).toEqual(["solid", "solid"]);
        // A line's own style is left alone by other changes.
        const own = setLineStyle(map, map.lines[0].id, "striped");
        expect(styles(editService(own, { ...A, color: ORANGE }))).toEqual(["striped", "solid"]);
    });

    it("reshapes all of the service's bullets, and only them, when its bullet shape changes", () => {
        const diamond = editService(map, { ...A, bulletShape: "diamond" });
        expect(bulletShapes(diamond)).toEqual(["diamond", "diamond", "circle", "circle", "diamond"]);
        expect(diamond.lines).toBe(map.lines);
        expect(bulletShapes(editService(diamond, A))).toEqual(bulletShapes(map));
        // A bullet's own shape is left alone by other changes.
        const own = replaceBullet(map, { ...bullets(map)[0], shape: "diamond" });
        const renamed = editService(own, { ...A, symbol: "H" });
        expect(bulletShapes(renamed)).toEqual(["diamond", "circle", "circle", "circle", "circle"]);
    });

    it("changes the symbol and shape of bullets together", () => {
        const out = editService(map, { ...A, symbol: "H", bulletShape: "diamond" });
        expect(symbols(out)).toEqual(["H", "H", "C", "C", "H"]);
        expect(bulletShapes(out)).toEqual(["diamond", "diamond", "circle", "circle", "diamond"]);
    });

    it("gives the service's bullets its new symbol", () => {
        const out = editService(map, { ...A, symbol: "H" });
        expect(symbols(out)).toEqual(["H", "H", "C", "C", "H"]);
        expect(out.services.map((s) => s.symbol)).toEqual(["H", "C"]);
    });

    it("renames only joined bullets of a service with no symbol", () => {
        const blank = createService("", BLUE);
        const joined = draw({ ...row("", "", ""), services: [blank] }, blank, 0, 1);
        expect(symbols(editService(joined, { ...blank, symbol: "SI" }))).toEqual(["SI", "SI", ""]);
    });

    it("leaves the document alone when there is no such service", () => {
        expect(editService(map, createService("A", ORANGE))).toBe(map);
    });
});

describe("deleteService", () => {
    it("removes the service and its lines, but not others of its color", () => {
        const blueC = { ...C, color: BLUE };
        const map = { ...row("", "", "", ""), services: [A, blueC] };
        const out = deleteService(draw(draw(map, A, 0, 1), blueC, 2, 3), A.id);
        expect(out.services).toEqual([blueC]);
        expect(lines(out)).toEqual([[2, 3, BLUE]]);
    });

    it("keeps its bullets, with no symbol", () => {
        const map = draw(row("", "", "C", "A"), A, 0, 1);
        const out = deleteService(map, A.id);
        expect(bullets(out)).toEqual(bullets(map).map((b) => (b.symbol === "A" ? { ...b, symbol: "" } : b)));
    });

    it("keeps other lines at its bullets", () => {
        const map = draw(draw(row("", "", ""), C, 0, 1), A, 1, 2);
        const out = deleteService(map, A.id);
        expect(symbols(out)).toEqual(["C", "", ""]);
        expect(lines(out)).toEqual([[0, 1, ORANGE]]);
    });

    it("leaves the document alone when there is no such service", () => {
        const map = row("Z");
        expect(deleteService(map, "Z")).toBe(map);
    });
});

describe("services that share a symbol", () => {
    const local = createService("7", BLUE);
    const express = createService("7", ORANGE);
    // The local joins 0 and 1, the express 2 and 3. Both could own 4.
    const empty = { ...row("", "", "", "", "7"), services: [local, express] };
    const map = draw(draw(empty, local, 0, 1), express, 2, 3);

    it("edits only the lines and bullets of the one edited", () => {
        const out = editService(map, { ...express, symbol: "8", color: "#ffffff", lineStyle: "striped" });
        expect(symbols(out)).toEqual(["7", "7", "8", "8", "7"]);
        expect(lines(out)).toEqual([
            [0, 1, BLUE],
            [2, 3, "#ffffff"],
        ]);
        expect(out.lines.map((l) => l.lineStyle)).toEqual(["solid", "striped"]);
    });

    it("lets one take the symbol of the other and stay apart from it", () => {
        const renamed = editService(map, { ...express, symbol: "8" });
        const back = editService(renamed, express);
        expect(symbols(back)).toEqual(symbols(map));
        expect(lines(editService(back, { ...local, color: "#ffffff" }))).toEqual([
            [0, 1, "#ffffff"],
            [2, 3, ORANGE],
        ]);
    });

    it("deletes only the lines and bullet symbols of the one deleted", () => {
        const out = deleteService(map, local.id);
        expect(out.services).toEqual([express]);
        expect(symbols(out)).toEqual(["", "", "7", "7", "7"]);
        expect(lines(out)).toEqual([[2, 3, ORANGE]]);
    });

    it("keeps the symbol of a bullet where the other one's line also ends when one is deleted", () => {
        const meeting = draw(draw(empty, local, 0, 1), express, 1, 2);
        const out = deleteService(meeting, local.id);
        expect(symbols(out)).toEqual(["", "7", "7", "", "7"]);
        expect(lines(out)).toEqual([[1, 2, ORANGE]]);
    });
});
