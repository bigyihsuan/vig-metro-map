import type { JSX } from "react/jsx-runtime";
import { useGridPosition, useViewport } from "../ViewportContext";
import { compareCoordinates } from "../../util/grid";
import type { MapBullet } from "../../model/mapDocument";
import Bullet from "../bullets/Bullet";
import TrunkTransfer from "../transfers/TrunkTransfer";

interface StationProps {
    id: string;
    name: string;
    bullets: MapBullet[];
}

function bulletAppearance(style: MapBullet["style"]): {
    color: "black" | "white" | "gray";
    shape: "circle" | "diamond";
} {
    switch (style) {
        case "express":
            return { color: "black", shape: "diamond" };
        case "limited":
            return { color: "white", shape: "circle" };
        case "bus-replacement":
            return { color: "gray", shape: "circle" };
        case "regular":
            return { color: "black", shape: "circle" };
    }
}

export default function Station({ id, name, bullets }: StationProps): JSX.Element {
    const { scale } = useViewport();
    const childCoordinates = bullets.map((bullet) => bullet.coordinate).toSorted(compareCoordinates);
    const topLeft = childCoordinates[0] ?? { x: 0, y: 0 };
    const topLeftGrid = useGridPosition({ x: topLeft.x, y: topLeft.y - 1 });
    const renderedBullets = bullets.map((item) => {
        const appearance = bulletAppearance(item.style);
        return (
            <Bullet
                key={item.id}
                coordinate={item.coordinate}
                letter={item.letter}
                color={appearance.color}
                shape={appearance.shape}
            />
        );
    });

    return (
        <>
            <TrunkTransfer coordinates={childCoordinates}>{renderedBullets}</TrunkTransfer>
            {name ? (
                <text
                    key={`${id}-label`}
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
            ) : null}
        </>
    );
}
