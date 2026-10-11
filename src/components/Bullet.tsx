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
        <svg
            style={{
                position: "fixed",
                left: `calc(50% + ${position.x}px)`,
                top: `calc(50% + ${position.y}px)`,
                width: UNIT_PX * scale,
                height: UNIT_PX * scale,
                transform: "translate(-50%, -50%)",
                zIndex: 1,
                pointerEvents: "none",
            }}
            viewBox="0 0 100 100"
            aria-hidden="true"
        >
            <circle cx="50" cy="50" r="50" />
        </svg>
    );
}
