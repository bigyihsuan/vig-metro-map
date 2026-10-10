import { useCallback, useEffect, useRef, type JSX } from "react";
import { useViewport } from "./ViewportContext";

const BASE_GRID_SIZE_PX = 40;

export default function Grid(): JSX.Element {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const viewport = useViewport();

    const draw = useCallback(() => {
        const canvas = canvasRef.current;
        const context = canvas?.getContext("2d");

        if (!canvas || !context) {
            return;
        }

        const width = canvas.clientWidth;
        const height = canvas.clientHeight;
        const rawGridSizePx = BASE_GRID_SIZE_PX * viewport.scale;
        const gridMultiplier = rawGridSizePx < 20 ? 2 ** Math.ceil(Math.log2(20 / rawGridSizePx)) : 1;
        const gridSize = rawGridSizePx * gridMultiplier;
        const originX = width / 2 + viewport.offsetX;
        const originY = height / 2 + viewport.offsetY;
        const firstColumn = Math.ceil(-originX / gridSize);
        const firstRow = Math.ceil(-originY / gridSize);

        context.clearRect(0, 0, width, height);
        context.lineWidth = 1;

        context.beginPath();
        context.strokeStyle = "#e8edf2";

        for (let column = firstColumn; originX + column * gridSize <= width; column += 1) {
            if (column % 5 !== 0) {
                const x = originX + column * gridSize;
                context.moveTo(x, 0);
                context.lineTo(x, height);
            }
        }

        for (let row = firstRow; originY + row * gridSize <= height; row += 1) {
            if (row % 5 !== 0) {
                const y = originY + row * gridSize;
                context.moveTo(0, y);
                context.lineTo(width, y);
            }
        }
        context.stroke();

        context.beginPath();
        context.strokeStyle = "#d5dde6";

        for (let column = firstColumn; originX + column * gridSize <= width; column += 1) {
            if (column % 5 === 0) {
                const x = originX + column * gridSize;
                context.moveTo(x, 0);
                context.lineTo(x, height);
            }
        }

        for (let row = firstRow; originY + row * gridSize <= height; row += 1) {
            if (row % 5 === 0) {
                const y = originY + row * gridSize;
                context.moveTo(0, y);
                context.lineTo(width, y);
            }
        }
        context.stroke();
    }, [viewport]);

    useEffect(() => {
        const canvas = canvasRef.current;

        if (!canvas) {
            return;
        }

        const resize = () => {
            const bounds = canvas.getBoundingClientRect();
            const pixelRatio = window.devicePixelRatio || 1;

            canvas.width = Math.round(bounds.width * pixelRatio);
            canvas.height = Math.round(bounds.height * pixelRatio);
            const context = canvas.getContext("2d");
            context?.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
            draw();
        };

        const resizeObserver = new ResizeObserver(resize);
        resizeObserver.observe(canvas);
        window.addEventListener("resize", resize);
        resize();

        return () => {
            resizeObserver.disconnect();
            window.removeEventListener("resize", resize);
        };
    }, [draw]);

    return (
        <canvas
            ref={canvasRef}
            aria-label="Infinite grid. Drag to pan and scroll to zoom."
            role="img"
            style={{
                position: "fixed",
                inset: 0,
                zIndex: 0,
                display: "block",
                width: "100vw",
                height: "100vh",
                background: "transparent",
                pointerEvents: "none",
            }}
        />
    );
}
