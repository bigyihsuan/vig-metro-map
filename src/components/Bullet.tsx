import type { JSX } from "react/jsx-runtime";
import { useGridPosition, useViewport, type GridCoordinate } from "./ViewportContext";
import { PADDING_PX, UNIT_PX } from "../constants";
import { toRune, type Rune } from "../util/rune";
import "./Bullet.css";

interface BulletProps {
    coordinate: GridCoordinate;
    letter: Rune<string>;
}

export default function Bullet({ coordinate, letter }: BulletProps): JSX.Element {
    const { scale } = useViewport();
    const position = useGridPosition(coordinate);

    return (
        <g
            style={{
                transform: `translate(calc(50vw + ${position.x}px), calc(50vh + ${position.y}px)) scale(${scale})`,
                transformBox: "view-box",
                transformOrigin: "0 0",
                fill: "#000000",
            }}
        >
            <circle cx="0" cy="0" r={UNIT_PX / 2} />
            <text
                x="0"
                y="0"
                textAnchor="middle"
                alignmentBaseline="central"
                fontSize={UNIT_PX - PADDING_PX * 1.75}
                className="bullet-letter"
            >
                {toRune(letter)}
            </text>
        </g>
    );
}
