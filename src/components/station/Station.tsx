import type { JSX } from "react/jsx-runtime";
import { useGridPosition, useViewport } from "../ViewportContext";
import { bulletCoordinates } from "../../util/grid";

interface StationProps {
    children: JSX.Element;
    name: string;
}

export default function Station({ children, name }: StationProps): JSX.Element {
    const { scale } = useViewport();
    // station can have either bullet or trunk transfer
    const childCoordinates = bulletCoordinates(children);
    const topLeft = childCoordinates.at(0)!;
    const topLeftGrid = useGridPosition({ x: topLeft.x, y: topLeft.y - 1 });

    return (
        <g>
            <text
                x={0}
                y={0}
                style={{
                    transform: `translate(calc(50vw + ${topLeftGrid.x}px), calc(50vh + ${topLeftGrid.y}px)) scale(${scale})`,
                    transformBox: "view-box",
                    transformOrigin: "0 0",
                    fontFamily: `"Inter", Arial, sans-serif`,
                }}
                textAnchor="start"
                dominantBaseline="central"
                alignmentBaseline="central"
            >
                {name}
            </text>
            {children}
        </g>
    );
}
