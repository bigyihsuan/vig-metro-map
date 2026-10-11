import type { JSX } from "react/jsx-runtime";
import { useGridPosition, useViewport, type GridCoordinate } from "./ViewportContext";
import { UNIT_PX } from "../constants";

interface BulletProps {
    coordinate: GridCoordinate;
}

export default function Bullet({ coordinate }: BulletProps): JSX.Element {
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
            <circle cx="0" cy="0" r={UNIT_PX / 2} />
        </g>
    );
}
