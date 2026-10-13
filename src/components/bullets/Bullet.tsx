import type { JSX } from "react/jsx-runtime";
import { useGridPosition, useViewport } from "../ViewportContext";
import { CELL_SIZE_PX, LINE_WIDTH, PADDING_PX } from "../../constants";
import { toRune } from "../../util/rune";
import "./Bullet.css";
import clsx from "clsx";
import { Color, NYCT } from "../../colors";
import type { GridCoordinate } from "../../util/grid";

// type BulletType = "regular" | "express" | "limited";
type BulletColor = "black" | "white" | "gray";
type BulletShape = "circle" | "diamond";

export interface BulletProps {
    coordinate: GridCoordinate;
    letter: string;
    color?: BulletColor;
    shape?: BulletShape;
}

function fillColor(color?: BulletColor): string {
    switch (color) {
        case "black":
            return Color.BLACK;
        case "white":
            return Color.WHITE;
        case "gray":
            return NYCT.LIGHT_GRAY;
        default:
            return Color.BLACK;
    }
}

function strokeColor(color?: BulletColor): string {
    switch (color) {
        case "black":
            return "none";
        case "gray":
        case "white":
            return Color.BLACK;
        default:
            return "none";
    }
}

function baseShape(shape?: BulletShape, color?: BulletColor): JSX.Element {
    const radius = LINE_WIDTH / 2;
    const sideLength = CELL_SIZE_PX / Math.SQRT2;

    const fill = fillColor(color);
    const stroke = strokeColor(color);
    const strokeWidth = PADDING_PX / 2;
    const shapeStyle: React.CSSProperties = { fill, stroke, strokeWidth };

    switch (shape) {
        case "circle":
        default:
            return <circle cx={0} cy={0} r={radius} style={shapeStyle} />;
        case "diamond":
            return (
                <rect
                    x={(-CELL_SIZE_PX * Math.SQRT1_2) / 2}
                    y={(-CELL_SIZE_PX * Math.SQRT1_2) / 2}
                    width={sideLength}
                    height={sideLength}
                    transform={`rotate(45)`}
                    style={shapeStyle}
                />
            );
    }
}

export default function Bullet({ coordinate, letter, color, shape }: BulletProps): JSX.Element {
    const { scale } = useViewport();
    const position = useGridPosition(coordinate);
    const bulletShape = baseShape(shape, color);
    const fontSize = CELL_SIZE_PX / 1.4;

    return (
        <g
            style={{
                transform: `translate(calc(50vw + ${position.x}px), calc(50vh + ${position.y}px)) scale(${scale})`,
                transformBox: "view-box",
                transformOrigin: "0 0",
            }}
        >
            {bulletShape}
            <text
                x={0}
                y={0}
                textAnchor="middle"
                dominantBaseline="central"
                alignmentBaseline="central"
                fontSize={fontSize}
                className={clsx("bullet-letter", `bullet-letter-${color}`)}
            >
                {toRune(letter)}
            </text>
        </g>
    );
}
