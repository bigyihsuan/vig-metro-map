import { useMouse } from "@reactuses/core";
import { useRef } from "react";
import type { JSX } from "react/jsx-runtime";
import { useViewport } from "../ViewportContext";

interface MouseTrackerProps {
    children: JSX.Element;
    preview?: JSX.Element;
}

export default function MouseTracker({ children, preview }: MouseTrackerProps): JSX.Element {
    const ref = useRef(null);
    const { offsetX, offsetY } = useViewport();

    // https://dev.to/childrentime/react-mouse-tracking-and-interactive-effects-without-external-libraries-382i#:~:text=Practical%20example%3A%20spotlight%20hover%20effect
    const mouse = useMouse(ref);
    const isInside =
        !Number.isNaN(mouse.pageX) &&
        // minimum elementX/Y so that it disappears when going over the side drawer
        mouse.elementX >= 0 &&
        mouse.elementY >= 0 &&
        // maximum elementX/Y + W/H so that it goes until the end of the children (canvas, in this case)
        mouse.pageX < mouse.elementX + mouse.elementW &&
        mouse.pageY < mouse.elementY + mouse.elementH;

    return (
        <div
            ref={ref}
            style={{
                height: "100%",
                width: "100%",
            }}
        >
            {isInside ? (
                <div
                    style={{
                        position: "absolute",
                        background: "transparent",
                        pointerEvents: "none",
                        transition: "opacity 0.2s",
                        opacity: 0.5,
                        zIndex: 999,
                        width: "100%",
                        height: "100%",
                        left: `calc(${mouse.pageX}px - 50vw - ${offsetX}px)`,
                        top: `calc(${mouse.pageY}px - 50vh - ${offsetY}px)`,
                    }}
                >
                    <svg
                        aria-hidden="true"
                        style={{
                            position: "absolute",
                            width: "100vw",
                            height: "100vh",
                            overflow: "visible",
                        }}
                    >
                        {preview}
                    </svg>
                </div>
            ) : null}
            {children}
        </div>
    );
}
