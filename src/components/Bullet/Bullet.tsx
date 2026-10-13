import type { JSX } from "react/jsx-runtime";
import { useGridPosition, useViewport, type GridCoordinate } from "../ViewportContext";
import { CELL_SIZE_PX, PADDING_PX, UNIT_PX } from "../../constants";
import { toRune, type Rune } from "../../util/rune";
import "./Bullet.css";
import clsx from "clsx";
import { Color, NYCT } from "../../colors";

type BulletColor = "black" | "white" | "gray";
type BulletShape = "circle" | "diamond";

interface BulletProps {
    coordinate: GridCoordinate;
    letter: Rune<string>;
    color: BulletColor;
    shape: BulletShape;
}

export default function Bullet({ coordinate, letter, color, shape }: BulletProps): JSX.Element {
    const { scale } = useViewport();
    const position = useGridPosition(coordinate);

    const fill = color === "white" ? Color.WHITE : color === "gray" ? NYCT.LIGHT_GRAY : Color.BLACK;
    const radius = UNIT_PX / 2 + PADDING_PX / 4;
    const stroke = color === "white" || color === "gray" ? Color.BLACK : Color.WHITE;
    const strokeWidth = PADDING_PX / 2;
    const sideLength = CELL_SIZE_PX / Math.SQRT2;
    const baseShape =
        shape === "circle" ? (
            <circle cx={0} cy={0} r={radius} style={{ fill, stroke, strokeWidth }} />
        ) : (
            <rect
                x={(-CELL_SIZE_PX * Math.SQRT1_2) / 2}
                y={(-CELL_SIZE_PX * Math.SQRT1_2) / 2}
                width={sideLength}
                height={sideLength}
                transform={`rotate(45)`}
                style={{ fill, stroke, strokeWidth }}
            />
        );

    return (
        <g
            style={{
                transform: `translate(calc(50vw + ${position.x}px), calc(50vh + ${position.y}px)) scale(${scale})`,
                transformBox: "view-box",
                transformOrigin: "0 0",
            }}
        >
            {baseShape}
            <text
                x={0}
                y={0}
                textAnchor="middle"
                alignmentBaseline="central"
                fontSize={UNIT_PX / 1.25}
                className={clsx("bullet-letter", `bullet-letter-${color}`)}
            >
                {toRune(letter)}
            </text>
        </g>
    );
}
