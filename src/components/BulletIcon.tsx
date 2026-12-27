import type { JSX } from "react/jsx-runtime";
import { U_PX } from "../constants/units";
import type { BulletAppearance } from "../model/bullet";
import BulletView from "./Bullet";

type BulletIconProps = {
    bullet: BulletAppearance;
    /** Width and height, in CSS px. */
    size: number;
    /** Outline color, in place of the one that suits the white map. */
    outlineColor?: string;
};

/** A bullet drawn on its own at icon size, for use in UI outside the map. */
export default function BulletIcon({ bullet, size, outlineColor }: BulletIconProps): JSX.Element {
    return (
        <svg
            width={size}
            height={size}
            viewBox={`${-U_PX / 2} ${-U_PX / 2} ${U_PX} ${U_PX}`}
            aria-hidden
            style={{ flexShrink: 0 }}
        >
            <BulletView
                bullet={{ ...bullet, point: { x: 0, y: 0 } }}
                outlineColor={outlineColor}
            />
        </svg>
    );
}
