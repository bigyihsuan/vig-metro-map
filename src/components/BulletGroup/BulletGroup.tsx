import type { JSX } from "react/jsx-runtime";
import { pairwise } from "../../util/array";
import type { BulletProps } from "../Bullet/Bullet";
import { CELL_SIZE_PX } from "../../constants";
import { useGridPosition as fromGridPosition } from "../ViewportContext";

interface BulletGroupProps {
    children: JSX.Element[];
}

export default function BulletGroup({ children }: BulletGroupProps): JSX.Element {
    const bulletPairs = pairwise(
        children.map((child) => (child.props as BulletProps).coordinate).toSorted((a, b) => a.x - b.x || a.y - b.y),
    );
    const transferLines = bulletPairs.map(([a, b]) => {
        const posA = fromGridPosition(a);
        const posB = fromGridPosition(b);

        return (
            <path
                key={`${a.x} ${a.y} ${b.x} ${b.y}`}
                stroke="black"
                strokeWidth={CELL_SIZE_PX / 2}
                d={`M ${posA.x} ${posA.y} L ${posB.x} ${posB.y}`}
            />
        );
    });

    return (
        <g>
            {children}
            {transferLines}
        </g>
    );
}
