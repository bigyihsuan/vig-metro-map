import type { JSX } from "react/jsx-runtime";
import { useViewport } from "../ViewportContext";
import type { TransferProps } from "./TransferProps";
import type { BulletProps } from "../bullets/Bullet";
import { CELL_SIZE_PX } from "../../constants";
import TrunkTransfer from "./TrunkTransfer";
import { compareCoordinates, type GridCoordinate } from "../../util/grid";

function childCoordinates(child: JSX.Element): GridCoordinate[] {
    const coordinates =
        child.type === TrunkTransfer
            ? (child.props as TransferProps).children.flatMap(childCoordinates)
            : [(child.props as BulletProps).coordinate];

    return coordinates.toSorted(compareCoordinates);
}

export default function ThinTransfer({ children }: TransferProps): JSX.Element {
    const { scale, offsetX, offsetY } = useViewport();

    const connectionGroups = children
        .map(childCoordinates) // JSX.Element to GridCoordinate[]
        .filter((coordinates) => coordinates.length > 0) // get only non-empty children
        .toSorted((a, b) => compareCoordinates(a.at(0)!, b.at(0)!)); // sort coordinates
    const bulletPairs = connectionGroups
        .slice(0, -1) // take all connection groups except the last one
        .flatMap((group, index) => {
            // map and flatten to...
            const start = group.at(-1);
            const end = connectionGroups.at(index + 1)?.at(0);

            return start && end
                ? [[start, end] as const] // a tuple of start and end coords if both exist
                : []; // otherwise nothing
        }); // flatMap removes the empty arrays

    const transferLines = bulletPairs.map(([a, b]) => {
        return (
            <path
                key={`${a.x} ${a.y} ${b.x} ${b.y}`}
                stroke="black"
                strokeWidth={CELL_SIZE_PX / 8}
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
