import { describe, expect, it } from "vitest";
import { Color } from "../constants/colors";
import {
    BulletShape,
    bulletOutlineColor,
    bulletSymbolColor,
    createBullet,
    createBulletAppearance,
    isValidSymbol,
} from "./bullet";

const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

describe("createBullet", () => {
    it("defaults to a black circle in the given station", () => {
        const bullet = createBullet("station", { x: 1, y: 2 }, "A");
        expect(bullet).toEqual({
            id: bullet.id,
            station: "station",
            point: { x: 1, y: 2 },
            shape: BulletShape.CIRCLE,
            symbol: "A",
            color: Color.BLACK,
        });
    });

    it("takes a shape and color", () => {
        const bullet = createBullet("station", { x: 0, y: 0 }, "6", { shape: BulletShape.DIAMOND, color: Color.GREEN });
        expect(bullet.shape).toBe(BulletShape.DIAMOND);
        expect(bullet.color).toBe(Color.GREEN);
    });

    it("gives each bullet a distinct UUID v4", () => {
        const a = createBullet("station", { x: 0, y: 0 }, "A");
        const b = createBullet("station", { x: 0, y: 0 }, "A");
        expect(a.id).toMatch(UUID_V4);
        expect(b.id).not.toBe(a.id);
    });

    it("keeps a given ID", () => {
        expect(createBullet("station", { x: 0, y: 0 }, "A", { id: "fixed" }).id).toBe("fixed");
    });

    it("allows an empty symbol", () => {
        expect(createBullet("station", { x: 0, y: 0 }, "").symbol).toBe("");
    });

    it("rejects a symbol longer than two characters", () => {
        expect(() => createBullet("station", { x: 0, y: 0 }, "ABC")).toThrow();
    });
});

describe("createBulletAppearance", () => {
    it("makes a bullet without an ID", () => {
        expect(createBulletAppearance({ x: 1, y: 2 }, "A")).toEqual({
            point: { x: 1, y: 2 },
            shape: BulletShape.CIRCLE,
            symbol: "A",
            color: Color.BLACK,
        });
    });

    it("rejects a symbol longer than two characters", () => {
        expect(() => createBulletAppearance({ x: 0, y: 0 }, "ABC")).toThrow();
    });
});

describe("isValidSymbol", () => {
    it("accepts empty, single-, and double-character symbols", () => {
        expect(isValidSymbol("")).toBe(true);
        expect(isValidSymbol("A")).toBe(true);
        expect(isValidSymbol("7")).toBe(true);
        expect(isValidSymbol("QB")).toBe(true);
    });

    it("counts user-perceived characters, not code units", () => {
        // Surrogate pair, combining accent, and an emoji ZWJ sequence: each one character.
        expect(isValidSymbol("🚇")).toBe(true);
        expect(isValidSymbol("e\u0301")).toBe(true);
        expect(isValidSymbol("👩‍👩‍👧")).toBe(true);
        expect(isValidSymbol("👩‍👩‍👧👩‍👩‍👧")).toBe(true);
    });

    it("rejects more than two characters", () => {
        expect(isValidSymbol("ABC")).toBe(false);
        expect(isValidSymbol("101")).toBe(false);
        expect(isValidSymbol("🚇🚇🚇")).toBe(false);
    });
});

describe("bulletOutlineColor", () => {
    it("outlines light colors in black", () => {
        expect(bulletOutlineColor(Color.WHITE)).toBe(Color.BLACK);
        expect(bulletOutlineColor(Color.GRAY)).toBe(Color.BLACK);
        expect(bulletOutlineColor(Color.LIGHT_GRAY)).toBe(Color.BLACK);
    });

    it("outlines other colors in their own color", () => {
        expect(bulletOutlineColor(Color.BLACK)).toBe(Color.BLACK);
        expect(bulletOutlineColor(Color.BLUE)).toBe(Color.BLUE);
        expect(bulletOutlineColor("#123456")).toBe("#123456");
    });

    it("ignores the case of the hex color", () => {
        expect(bulletOutlineColor("#FFFFFF")).toBe(Color.BLACK);
    });
});

describe("bulletSymbolColor", () => {
    it("uses the NYCT text color for NYCT colors", () => {
        expect(bulletSymbolColor(Color.BLUE)).toBe(Color.WHITE);
        expect(bulletSymbolColor(Color.YELLOW)).toBe(Color.BLACK);
        expect(bulletSymbolColor(Color.LIGHT_BLUE)).toBe(Color.BLACK);
        expect(bulletSymbolColor(Color.GRAY)).toBe(Color.WHITE);
    });

    it("ignores the case of the hex color", () => {
        expect(bulletSymbolColor(Color.YELLOW.toUpperCase())).toBe(Color.BLACK);
    });

    it("picks the more contrasting of black and white for other colors", () => {
        expect(bulletSymbolColor(Color.BLACK)).toBe(Color.WHITE);
        expect(bulletSymbolColor(Color.WHITE)).toBe(Color.BLACK);
        expect(bulletSymbolColor("#00008b")).toBe(Color.WHITE); // dark blue
        expect(bulletSymbolColor("#ffff99")).toBe(Color.BLACK); // pale yellow
    });
});
