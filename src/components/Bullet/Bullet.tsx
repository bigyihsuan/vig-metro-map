import type { JSX } from "react/jsx-runtime";
import { useGridPosition, useViewport, type GridCoordinate } from "../ViewportContext";
import { PADDING_PX, UNIT_PX } from "../../constants";
import { toRune, type Rune } from "../../util/rune";
import "./Bullet.css";
import clsx from "clsx";

type BulletColor = "black" | "white";

interface BulletProps {
    coordinate: GridCoordinate;
    letter: Rune<string>;
    color: BulletColor;
}

export default function Bullet({ coordinate, letter, color }: BulletProps): JSX.Element {
    const { scale } = useViewport();
    const position = useGridPosition(coordinate);

    return (
        <g
            style={{
                transform: `translate(calc(50vw + ${position.x}px), calc(50vh + ${position.y}px)) scale(${scale})`,
                transformBox: "view-box",
                transformOrigin: "0 0",
            }}
        >
            <circle
                cx="0"
                cy="0"
                r={UNIT_PX / 2 - (color === "black" ? 0 : PADDING_PX / 4)}
                style={{
                    fill: color,
                    stroke: color === "black" ? "none" : "black",
                    strokeWidth: color === "black" ? 0 : PADDING_PX / 2,
                }}
            />
            <text
                x="0"
                y="0"
                textAnchor="middle"
                alignmentBaseline="central"
                fontSize={UNIT_PX - PADDING_PX * 1.75}
                className={clsx("bullet-letter", `bullet-letter-${color}`)}
            >
                {toRune(letter)}
            </text>
        </g>
    );
}
