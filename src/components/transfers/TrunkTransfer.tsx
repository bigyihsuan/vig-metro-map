import type { JSX } from "react/jsx-runtime";
import { pairwise } from "../../util/array";
import { CELL_SIZE_PX } from "../../constants";
import { useViewport } from "../ViewportContext";
import { compareCoordinates } from "../../util/grid";
import type { GridCoordinate } from "../../util/grid";

export default function TrunkTransfer({ children, coordinates }: { children: JSX.Element[]; coordinates: GridCoordinate[] }): JSX.Element {
    const { scale, offsetX, offsetY } = useViewport();
    const bulletPairs = pairwise(coordinates.toSorted(compareCoordinates));
    const transferLines = bulletPairs.map(([a, b]) => {
        return (
            <path
                key={`${a.x} ${a.y} ${b.x} ${b.y}`}
                stroke="black"
                strokeWidth={CELL_SIZE_PX / 2}
                d={`M ${a.x * CELL_SIZE_PX} ${a.y * CELL_SIZE_PX} L ${b.x * CELL_SIZE_PX} ${b.y * CELL_SIZE_PX}`}
            />
        );
    });

    return (
        <g>
            <g
                style={{
                    transform: `translate(calc(50vw + ${offsetX}px), calc(50vh + ${offsetY}px)) scale(${scale})`,
                    transformBox: "view-box",
                    transformOrigin: "0 0",
                }}
            >
                {transferLines}
            </g>
            {children}
        </g>
    );
}
