import { v4 as uuidv4 } from "uuid";
import { Color, NYCT, NYCTTextColor, type NYCTColor } from "../colors";
import type { Point } from "./point";

export const BulletShape = {
    CIRCLE: "circle",
    DIAMOND: "diamond",
} as const;
export type BulletShape = (typeof BulletShape)[keyof typeof BulletShape];

/**
 * A service bullet. Plain data, so it can live in the map document as JSON.
 * Belongs to the station named by `station`, if any; positioned on the
 * center of a grid cell.
 */
type Bullet = {
    /** Stable unique ID (UUID v4), for referring to the bullet across edits. */
    id: string;
    /**
     * ID of the station whose `bullets` hold this bullet, or null for a
     * free-floating bullet. Kept in step with the station by `createStation`.
     */
    station: string | null;
    /** Integer grid coordinates of the cell the bullet sits in. */
    point: Point;
    /** Default circle. */
    shape: BulletShape;
    /**
     * A single character, always present. May be the empty string, which
     * draws a bullet with no symbol (e.g. Staten Island Railroad).
     */
    symbol: string;
    /** Hex color of the bullet's fill. Default black. */
    color: string;
};

/**
 * What a bullet looks like and where it sits, without the IDs that only
 * bullets in the document need. Enough to draw one, such as a ghost preview.
 */
type BulletAppearance = Omit<Bullet, "id" | "station">;

export type { Bullet, BulletAppearance };

type BulletOptions = { shape?: BulletShape; color?: string };

/** A bullet that is only drawn, never added to the document, so it gets no ID. */
export function createBulletAppearance(point: Point, symbol: string, options: BulletOptions = {}): BulletAppearance {
    if (!isValidSymbol(symbol)) {
        throw new Error(`Bullet symbol must be at most one character, got "${symbol}"`);
    }
    return {
        point,
        shape: options.shape ?? BulletShape.CIRCLE,
        symbol,
        color: options.color ?? Color.BLACK,
    };
}

/**
 * A free-floating bullet for the document, with a new UUID v4 unless an ID is
 * given. `createStation` takes it into a station.
 */
export function createBullet(point: Point, symbol: string, options: BulletOptions & { id?: string } = {}): Bullet {
    return { id: options.id ?? uuidv4(), station: null, ...createBulletAppearance(point, symbol, options) };
}

/** A symbol is empty or exactly one user-perceived character. */
export function isValidSymbol(symbol: string): boolean {
    const segments = new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(symbol);
    return [...segments].length <= 1;
}

/** Light bullets that would vanish against the white map get a black outline. */
const BLACK_OUTLINED: ReadonlySet<string> = new Set([Color.WHITE, Color.GRAY, Color.LIGHT_GRAY]);

/** Outline color; the bullet's own color unless it is a light color. */
export function bulletOutlineColor(color: string): string {
    return BLACK_OUTLINED.has(color.toLowerCase()) ? Color.BLACK : color;
}

/** NYCT fill hex → its text color. */
const NYCT_TEXT_BY_HEX: ReadonlyMap<string, string> = new Map(
    (Object.keys(NYCT) as NYCTColor[]).map((name) => [NYCT[name], NYCTTextColor[name]]),
);

/**
 * Symbol color: the NYCT text color for NYCT colors; otherwise whichever of
 * black or white contrasts more with the bullet.
 */
export function bulletSymbolColor(color: string): string {
    const nyct = NYCT_TEXT_BY_HEX.get(color.toLowerCase());
    if (nyct) return nyct;
    const l = relativeLuminance(color);
    const contrastWithBlack = (l + 0.05) / 0.05;
    const contrastWithWhite = 1.05 / (l + 0.05);
    return contrastWithBlack > contrastWithWhite ? Color.BLACK : Color.WHITE;
}

/** WCAG relative luminance of a #rrggbb color. */
function relativeLuminance(hex: string): number {
    const n = parseInt(hex.replace("#", ""), 16);
    const [r, g, b] = [(n >> 16) & 0xff, (n >> 8) & 0xff, n & 0xff].map((c) => {
        const s = c / 255;
        return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
