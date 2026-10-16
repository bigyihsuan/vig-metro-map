import type { JSX } from "react/jsx-runtime";
import { useViewport } from "../ViewportContext";

interface StationProps {
    children: JSX.Element;
    name: string;
}

export default function Station({ children, name }: StationProps): JSX.Element {
    const { scale, offsetX, offsetY } = useViewport();

    return (
        <g>
            <text
                style={{
                    transform: `translate(calc(50vw + ${offsetX}px), calc(50vh + ${offsetY}px)) scale(${scale})`,
                    transformBox: "view-box",
                    transformOrigin: "0 0",
                }}
            >
                {name}
            </text>
            {children}
        </g>
    );
}
