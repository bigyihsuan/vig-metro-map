import type { JSX } from "react/jsx-runtime";
import { pairwise } from "../../util/array";
import type { BulletProps } from "../bullets/Bullet";
import { CELL_SIZE_PX } from "../../constants";
import { useViewport } from "../ViewportContext";
import type { TransferProps } from "./TransferProps";
import { compareCoordinates } from "../../util/grid";

export default function TrunkTransfer({ children }: TransferProps): JSX.Element {
    const { scale, offsetX, offsetY } = useViewport();
    const childProps = children.map((child) => child.props as BulletProps);
    const bulletPairs = pairwise(childProps.map((c) => c.coordinate).toSorted(compareCoordinates));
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
