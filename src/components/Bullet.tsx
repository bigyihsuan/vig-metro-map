import type { JSX } from "react/jsx-runtime";
import { useViewport } from "./ViewportContext";

export default function Bullet(): JSX.Element {
    const { scale, offsetX, offsetY } = useViewport();

    return (
        <svg
            style={{
                position: "fixed",
                left: `calc(50% + ${offsetX}px)`,
                top: `calc(50% + ${offsetY}px)`,
                width: 40 * scale,
                height: 40 * scale,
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
