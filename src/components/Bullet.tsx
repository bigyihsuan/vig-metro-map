import "@fontsource-variable/inter";
import type { JSX } from "react/jsx-runtime";
import { CELL_PX, P_PX, U_PX } from "../constants/units";
import { BulletShape, bulletOutlineColor, bulletSymbolColor, type BulletAppearance } from "../model/bullet";
import type { Position } from "../model/point";
import { elementRefProps, type ElementRef } from "../model/elementRef";

export const BULLET_FONT_FAMILY = "'Inter Variable', sans-serif";

const OUTLINE_PX = P_PX / 2;
/** Symbol size relative to the bullet's diameter, the same for every shape. */
const FONT_SCALE = 0.85;
const FONT_WEIGHT = 700;
const GHOST_OPACITY = 0.4;

type BulletViewProps = {
    /** The bullet to draw. Needs no ID, so previews can be drawn without one. */
    bullet: BulletAppearance;
    /** Where on the map to center it. Default the cell of its slot, which is only right outside a diagonal station. */
    position?: Position;
    /** Width across, outline included, in units of `u`. Default 1, the size of a station's bullet. */
    diameter?: number;
    /** Outline color, in place of the one that suits the white map. */
    outlineColor?: string;
    /** Draw translucent, as a placement preview. */
    ghost?: boolean;
    /** Makes the bullet clickable, reporting this ref when clicked. */
    elementRef?: ElementRef;
};

/**
 * Renders a bullet in world coordinates (SVG user units = world px), centered
 * on its position. Its outer edge, outline included, is exactly `diameter` u across.
 */
export default function BulletView({
    bullet,
    position = bullet.point,
    diameter = 1,
    outlineColor = bulletOutlineColor(bullet.color),
    ghost = false,
    elementRef,
}: BulletViewProps): JSX.Element {
    const cx = position.x * CELL_PX;
    const cy = position.y * CELL_PX;
    // Inset the path by half the stroke so the outline stays inside the diameter.
    const r = (diameter * U_PX - OUTLINE_PX) / 2;
    const fill = bullet.color;

    return (
        <g
            transform={`translate(${cx} ${cy})`}
            opacity={ghost ? GHOST_OPACITY : undefined}
            {...(elementRef && elementRefProps(elementRef))}
        >
            {bullet.shape === BulletShape.DIAMOND ? (
                <polygon
                    points={`0,${-r} ${r},0 0,${r} ${-r},0`}
                    fill={fill}
                    stroke={outlineColor}
                    strokeWidth={OUTLINE_PX}
                    strokeLinejoin="round"
                />
            ) : (
                <circle
                    r={r}
                    fill={fill}
                    stroke={outlineColor}
                    strokeWidth={OUTLINE_PX}
                />
            )}
            {bullet.symbol !== "" && (
                <text
                    textAnchor="middle"
                    dominantBaseline="central"
                    fill={bulletSymbolColor(bullet.color)}
                    fontFamily={BULLET_FONT_FAMILY}
                    fontWeight={FONT_WEIGHT}
                    fontSize={diameter * U_PX * FONT_SCALE * (bullet.symbol.length === 1 ? 1 : 0.8)}
                    // Show the symbol as typed, even inside UI that uppercases text.
                    style={{ textTransform: "none" }}
                >
                    {bullet.symbol}
                </text>
            )}
        </g>
    );
}
