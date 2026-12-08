import {
    createContext,
    useContext,
    useRef,
    useState,
    type JSX,
    type PointerEvent,
    type ReactNode,
    type WheelEvent,
} from "react";
import { CELL_SIZE_PX, MAX_SCALE, MIN_SCALE } from "../constants";
import type { GridCoordinate } from "../util/grid";

export interface Viewport {
    scale: number;
    offsetX: number;
    offsetY: number;
}

export interface ViewportPosition {
    x: number;
    y: number;
}

interface Drag {
    pointerId: number;
    startX: number;
    startY: number;
    offsetX: number;
    offsetY: number;
}

interface ViewportContextValue {
    viewport: Viewport;
    toViewportPosition: (coordinate: GridCoordinate) => ViewportPosition;
}

const ViewportContext = createContext<ViewportContextValue | null>(null);

export function ViewportProvider({ children }: { children: ReactNode }): JSX.Element {
    const [viewport, setViewport] = useState<Viewport>({
        scale: 1,
        offsetX: 0,
        offsetY: 0,
    });
    const viewportRef = useRef(viewport);
    const dragRef = useRef<Drag | null>(null);

    const handleWheel = (event: WheelEvent<HTMLDivElement>) => {
        const target = event.target;
        if (!(target instanceof Element) || !target.closest("[data-map-surface]")) {
            return;
        }
        const bounds = event.currentTarget.getBoundingClientRect();
        const pointerX = event.clientX - bounds.left;
        const pointerY = event.clientY - bounds.top;
        const current = viewportRef.current;
        const nextScale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, current.scale * Math.exp(-event.deltaY * 0.001)));
        const zoomRatio = nextScale / current.scale;
        const nextViewport = {
            scale: nextScale,
            offsetX: pointerX - bounds.width / 2 - (pointerX - bounds.width / 2 - current.offsetX) * zoomRatio,
            offsetY: pointerY - bounds.height / 2 - (pointerY - bounds.height / 2 - current.offsetY) * zoomRatio,
        };

        viewportRef.current = nextViewport;
        setViewport(nextViewport);
    };

    const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
        if (event.button !== 0) {
            return;
        }
        const target = event.target;
        if (!(target instanceof Element) || !target.closest("[data-map-surface]")) {
            return;
        }

        dragRef.current = {
            pointerId: event.pointerId,
            startX: event.clientX,
            startY: event.clientY,
            offsetX: viewportRef.current.offsetX,
            offsetY: viewportRef.current.offsetY,
        };
        event.currentTarget.setPointerCapture(event.pointerId);
    };

    const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
        const drag = dragRef.current;

        if (drag?.pointerId !== event.pointerId) {
            return;
        }

        const nextViewport = {
            ...viewportRef.current,
            offsetX: drag.offsetX + event.clientX - drag.startX,
            offsetY: drag.offsetY + event.clientY - drag.startY,
        };

        viewportRef.current = nextViewport;
        setViewport(nextViewport);
    };

    const endDrag = (event: PointerEvent<HTMLDivElement>) => {
        if (dragRef.current?.pointerId === event.pointerId) {
            dragRef.current = null;
        }
    };

    return (
        <ViewportContext.Provider
            value={{
                viewport,
                toViewportPosition: (coordinate) => {
                    if (!Number.isInteger(coordinate.x) || !Number.isInteger(coordinate.y)) {
                        throw new RangeError("Grid coordinates must be integers.");
                    }

                    const cellSize = CELL_SIZE_PX * viewport.scale;

                    return {
                        x: viewport.offsetX + coordinate.x * cellSize,
                        y: viewport.offsetY + coordinate.y * cellSize,
                    };
                },
            }}
        >
            <div
                onWheel={handleWheel}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={endDrag}
                onPointerCancel={endDrag}
                style={{
                    position: "fixed",
                    inset: 0,
                    overflow: "hidden",
                    touchAction: "none",
                }}
            >
                {children}
            </div>
        </ViewportContext.Provider>
    );
}

/**
 * `useViewport` allows components to pan and zoom with all other components.
 */
// eslint-disable-next-line react-refresh/only-export-components
export function useViewport(): Viewport {
    const context = useContext(ViewportContext);

    if (!context) {
        throw new Error("useViewport must be used within a ViewportProvider.");
    }

    return context.viewport;
}

/**
 * Converts an integer grid coordinate into an offset from the viewport center.
 */
// eslint-disable-next-line react-refresh/only-export-components
export function useGridPosition(coordinate: GridCoordinate): ViewportPosition {
    const context = useContext(ViewportContext);

    if (!context) {
        throw new Error("useGridPosition must be used within a ViewportProvider.");
    }

    return context.toViewportPosition(coordinate);
}
