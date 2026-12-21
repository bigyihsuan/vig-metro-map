import "@fontsource-variable/inter";
import type { JSX } from "react/jsx-runtime";
import { CELL_PX, P_PX, U_PX } from "../constants";
import { BulletShape, bulletOutlineColor, bulletSymbolColor, type Bullet } from "../model/bullet";
import { useGlyphCenter } from "./glyphCenter";

export const BULLET_FONT_FAMILY = "'Inter Variable', sans-serif";

const RADIUS = U_PX / 2;
const OUTLINE_PX = P_PX / 2;
/** Symbol size relative to the bullet's 1u diameter, the same for every shape. */
const FONT_SIZE = U_PX * 0.7;
const FONT_WEIGHT = 700;
/** CSS font shorthand matching the symbol's SVG text attributes, for measuring. */
const SYMBOL_FONT = `${FONT_WEIGHT} ${FONT_SIZE}px ${BULLET_FONT_FAMILY}`;
const GHOST_OPACITY = 0.4;

type BulletViewProps = {
    bullet: Bullet;
    /** Draw translucent, as a placement preview. */
    ghost?: boolean;
};

/**
 * Renders a bullet in world coordinates (SVG user units = world px), centered
 * on its grid cell. Its outer edge, outline included, is exactly 1u across.
 */
export default function BulletView({ bullet, ghost = false }: BulletViewProps): JSX.Element {
    const cx = bullet.point.x * CELL_PX;
    const cy = bullet.point.y * CELL_PX;
    // Inset the path by half the stroke so the outline stays inside 1u.
    const r = RADIUS - OUTLINE_PX / 2;
    const fill = bullet.color;
    const stroke = bulletOutlineColor(bullet.color);
    // Place the text so the center of its ink, not its em box, sits on the bullet's center.
    const ink = useGlyphCenter(SYMBOL_FONT, bullet.symbol);

    return (
        <g transform={`translate(${cx} ${cy})`} opacity={ghost ? GHOST_OPACITY : undefined}>
            {bullet.shape === BulletShape.DIAMOND ? (
                <polygon
                    points={`0,${-r} ${r},0 0,${r} ${-r},0`}
                    fill={fill}
                    stroke={stroke}
                    strokeWidth={OUTLINE_PX}
                    strokeLinejoin="round"
                />
            ) : (
                <circle r={r} fill={fill} stroke={stroke} strokeWidth={OUTLINE_PX} />
            )}
            {bullet.symbol !== "" && (
                <text
                    x={-ink.x}
                    y={-ink.y}
                    textAnchor="start"
                    dominantBaseline="alphabetic"
                    fill={bulletSymbolColor(bullet.color)}
                    fontFamily={BULLET_FONT_FAMILY}
                    fontWeight={FONT_WEIGHT}
                    fontSize={FONT_SIZE}
                    // Show the symbol as typed, even inside UI that uppercases text.
                    style={{ textTransform: "none" }}
                >
                    {bullet.symbol}
                </text>
            )}
        </g>
    );
}
