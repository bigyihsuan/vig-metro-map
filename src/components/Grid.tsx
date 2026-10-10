import { useEffect, useRef, type JSX, type PointerEvent } from "react";

// Viewport is an object that stores where the current view is relative to the 1-to-1 grid.
interface Viewport {
    scale: number; // scaling factor
    offsetX: number; // offset from x=0
    offsetY: number; // offset from y=0
}

// Drag is an object that stores the origin point of where a grid drag has begun.
interface Drag {
    pointerId: number;
    startX: number;
    startY: number;
    offsetX: number;
    offsetY: number;
}

const BASE_GRID_SIZE_PX = 40;
const MIN_SCALE = 0.2;
const MAX_SCALE = 8;

export default function Grid(): JSX.Element {
    // ref to the canvas element.
    const canvasRef = useRef<HTMLCanvasElement>(null);
    // ref to the current scaling and offsets for the view.
    const viewportRef = useRef<Viewport>({
        scale: 1,
        offsetX: 0,
        offsetY: 0,
    });

    // dragRef.current is used to signify that a grid drag has begun,
    // storing the location and viewport offsets.
    const dragRef = useRef<Drag | null>(null);

    // redrawRef is used to call re-drawing whenever the canvas zooms or moves.
    // its .current value is either an empty function or the draw() function that re-draws the canvas.
    const redrawRef = useRef<() => void>(() => {
        /* empty */
    });

    useEffect(() => {
        const canvas = canvasRef.current;
        const context = canvas?.getContext("2d");

        if (!canvas || !context) {
            return;
        }

        let width = 0;
        let height = 0;
        let pixelRatio = 1;

        // draws the grid
        const draw = () => {
            const { scale, offsetX, offsetY } = viewportRef.current;
            const rawGridSizePx = BASE_GRID_SIZE_PX * scale;
            const gridMultiplier = rawGridSizePx < 20 ? 2 ** Math.ceil(Math.log2(20 / rawGridSizePx)) : 1;
            const gridSize = rawGridSizePx * gridMultiplier;
            const originX = width / 2 + offsetX;
            const originY = height / 2 + offsetY;
            const firstColumn = Math.ceil(-originX / gridSize);
            const firstRow = Math.ceil(-originY / gridSize);

            context.clearRect(0, 0, width, height);
            context.lineWidth = 1;

            // draw the minor gridlines
            context.beginPath();
            context.strokeStyle = "#e8edf2";

            // draw minor vertical lines.
            for (let column = firstColumn; originX + column * gridSize <= width; column += 1) {
                if (column % 5 !== 0) {
                    const x = originX + column * gridSize;
                    context.moveTo(x, 0);
                    context.lineTo(x, height);
                }
            }

            // draw horizontal lines.
            for (let row = firstRow; originY + row * gridSize <= height; row += 1) {
                if (row % 5 !== 0) {
                    const y = originY + row * gridSize;
                    context.moveTo(0, y);
                    context.lineTo(width, y);
                }
            }

            context.stroke(); // finish up the minor grid lines.
            context.beginPath(); // start the major gridlines.
            context.strokeStyle = "#d5dde6";

            // vertical major gridlines
            for (let column = firstColumn; originX + column * gridSize <= width; column += 1) {
                if (column % 5 === 0) {
                    const x = originX + column * gridSize;
                    context.moveTo(x, 0);
                    context.lineTo(x, height);
                }
            }
            // horizontal major gridlines
            for (let row = firstRow; originY + row * gridSize <= height; row += 1) {
                if (row % 5 === 0) {
                    const y = originY + row * gridSize;
                    context.moveTo(0, y);
                    context.lineTo(width, y);
                }
            }

            context.stroke();
        };

        // rezizes the canvas when the window size changes.
        const resize = () => {
            const bounds = canvas.getBoundingClientRect();
            width = bounds.width;
            height = bounds.height;
            pixelRatio = window.devicePixelRatio || 1;

            canvas.width = Math.round(width * pixelRatio);
            canvas.height = Math.round(height * pixelRatio);
            context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
            // update the grid with new window size
            draw();
        };

        // handles scrolling to zoom in and out.
        const handleWheel = (event: WheelEvent) => {
            event.preventDefault();

            const bounds = canvas.getBoundingClientRect();
            const pointerX = event.clientX - bounds.left;
            const pointerY = event.clientY - bounds.top;
            const viewport = viewportRef.current;
            const nextScale = Math.min(
                MAX_SCALE,
                Math.max(MIN_SCALE, viewport.scale * Math.exp(-event.deltaY * 0.001)),
            );
            const zoomRatio = nextScale / viewport.scale;

            viewportRef.current = {
                scale: nextScale,
                offsetX: pointerX - bounds.width / 2 - (pointerX - bounds.width / 2 - viewport.offsetX) * zoomRatio,
                offsetY: pointerY - bounds.height / 2 - (pointerY - bounds.height / 2 - viewport.offsetY) * zoomRatio,
            };

            draw();
        };

        redrawRef.current = draw;
        const resizeObserver = new ResizeObserver(resize);

        resizeObserver.observe(canvas);
        window.addEventListener("resize", resize);
        canvas.addEventListener("wheel", handleWheel, { passive: false });
        resize(); // initial draw by "resizing" the canvas.

        // cleanup function
        return () => {
            resizeObserver.disconnect();
            window.removeEventListener("resize", resize);
            canvas.removeEventListener("wheel", handleWheel);
            redrawRef.current = () => {
                /* empty */
            };
        };
    }, []);

    const handlePointerDown = (event: PointerEvent<HTMLCanvasElement>) => {
        dragRef.current = {
            pointerId: event.pointerId,
            startX: event.clientX,
            startY: event.clientY,
            offsetX: viewportRef.current.offsetX,
            offsetY: viewportRef.current.offsetY,
        };
        event.currentTarget.setPointerCapture(event.pointerId);
        event.currentTarget.style.cursor = "grabbing";
    };

    const handlePointerMove = (event: PointerEvent<HTMLCanvasElement>) => {
        const drag = dragRef.current;

        if (drag?.pointerId !== event.pointerId) {
            return;
        }

        viewportRef.current.offsetX = drag.offsetX + event.clientX - drag.startX;
        viewportRef.current.offsetY = drag.offsetY + event.clientY - drag.startY;
        redrawRef.current();
    };

    const endDrag = (event: PointerEvent<HTMLCanvasElement>) => {
        if (dragRef.current?.pointerId !== event.pointerId) {
            return;
        }

        dragRef.current = null;
        event.currentTarget.style.cursor = "grab";
    };

    return (
        <canvas
            ref={canvasRef}
            aria-label="Infinite grid. Drag to pan and scroll to zoom."
            role="img"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
            style={{
                position: "fixed",
                inset: 0,
                zIndex: 0,
                display: "block",
                width: "100vw",
                height: "100vh",
                background: "transparent",
                cursor: "grab",
                touchAction: "none",
            }}
        />
    );
}
