import type { JSX } from "react/jsx-runtime";
import { useGridPosition, useViewport } from "../ViewportContext";
import { bulletCoordinates } from "../../util/grid";
import { bullet, type BulletModel } from "../../model/bullet";
import TrunkTransfer from "../transfers/TrunkTransfer";

interface StationProps {
    name: string;
    bullets: BulletModel[];
}

export default function Station({ name, bullets }: StationProps): JSX.Element {
    const { scale } = useViewport();
    const bs = <TrunkTransfer>{bullets.map((b) => bullet(b))}</TrunkTransfer>;

    const childCoordinates = bulletCoordinates(bs);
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
            {bs}
        </g>
    );
}
