import { useCallback, useEffect, useRef, type JSX } from "react";
import { useViewport } from "./ViewportContext";
import { CELL_SIZE_PX } from "../constants";
import { Color, GridLines } from "../colors";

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
        const gridSize = CELL_SIZE_PX * viewport.scale;
        const originX = width / 2 + viewport.offsetX + gridSize / 2;
        const originY = height / 2 + viewport.offsetY + gridSize / 2;
        const firstColumn = Math.ceil(-originX / gridSize);
        const firstRow = Math.ceil(-originY / gridSize);

        context.clearRect(0, 0, width, height);
        context.lineWidth = 1;

        context.beginPath();
        context.strokeStyle = GridLines.MINOR;

        for (let column = firstColumn; originX + column * gridSize <= width; column += 1) {
            if ((column + 3) % 5 !== 0) {
                const x = originX + column * gridSize;
                context.moveTo(x, 0);
                context.lineTo(x, height);
            }
        }

        for (let row = firstRow; originY + row * gridSize <= height; row += 1) {
            if ((row + 3) % 5 !== 0) {
                const y = originY + row * gridSize;
                context.moveTo(0, y);
                context.lineTo(width, y);
            }
        }
        context.stroke();

        context.beginPath();
        context.strokeStyle = GridLines.MAJOR;

        for (let column = firstColumn; originX + column * gridSize <= width; column += 1) {
            if ((column + 3) % 5 === 0) {
                const x = originX + column * gridSize;
                context.moveTo(x, 0);
                context.lineTo(x, height);
            }
        }

        for (let row = firstRow; originY + row * gridSize <= height; row += 1) {
            if ((row + 3) % 5 === 0) {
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
                zIndex: -999,
                display: "block",
                width: "100vw",
                height: "100vh",
                background: Color.WHITE,
                pointerEvents: "none",
            }}
        />
    );
}
