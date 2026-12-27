import { useEffect, useRef, useState, type MouseEvent, type PointerEvent, type ReactNode } from "react";
import type { JSX } from "react/jsx-runtime";
import { Color, GridLines } from "../constants/colors";
import { CELL_PX } from "../constants/units";
import { cellAt, type Point, type Position } from "../model/point";

/** Screen-space line widths (CSS px), independent of zoom. */
const MINOR_LINE_PX = 1;
const MAJOR_LINE_PX = MINOR_LINE_PX * 2;
/** Every MAJOR_EVERY-th grid line is drawn at double thickness. */
const MAJOR_EVERY = 5;

const MIN_ZOOM = 0.01;
const MAX_ZOOM = 10;
/** Zoom multiplier per pixel of wheel delta. */
const ZOOM_SENSITIVITY = 0.0015;
/** A press that moves less than this (CSS px) is a click, not a pan. */
const CLICK_SLOP_PX = 4;

export type Viewport = {
    /** Screen offset (CSS px) of world (0,0) from the center of the canvas. */
    panX: number;
    panY: number;
    /** Screen px per world px. At 1, grid lines are CELL_PX apart. */
    zoom: number;
};

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/**
 * Grid lines sit at world coordinate (k + 0.5) * CELL_PX, so (0,0) is the
 * center of a cell. Major lines are k ≡ 2 (mod 5), which makes the major
 * lines symmetric about the origin (±2.5, ±7.5, ... cells) and puts the
 * origin cell in the middle of a 5x5 block.
 */
function isMajor(k: number): boolean {
    const half = Math.floor(MAJOR_EVERY / 2);
    return (((k - half) % MAJOR_EVERY) + MAJOR_EVERY) % MAJOR_EVERY === 0;
}

function drawGrid(ctx: CanvasRenderingContext2D, width: number, height: number, view: Viewport) {
    ctx.fillStyle = Color.WHITE;
    ctx.fillRect(0, 0, width, height);

    const spacing = CELL_PX * view.zoom;
    // Screen position of world (0,0).
    const originX = width / 2 + view.panX;
    const originY = height / 2 + view.panY;
    // Screen position of grid line k along an axis: origin + (k + 0.5) * spacing.
    const drawMinor = spacing >= 4;

    const strokeAxis = (origin: number, length: number, vertical: boolean) => {
        const kStart = Math.ceil(-origin / spacing - 0.5) - 1;
        const kEnd = Math.floor((length - origin) / spacing - 0.5) + 1;
        for (let k = kStart; k <= kEnd; k++) {
            const major = isMajor(k);
            if (!major && !drawMinor) continue;
            const lineWidth = major ? MAJOR_LINE_PX : MINOR_LINE_PX;
            let pos = origin + (k + 0.5) * spacing;
            // Snap to the pixel grid so 1px lines stay crisp.
            pos = lineWidth % 2 === 1 ? Math.round(pos - 0.5) + 0.5 : Math.round(pos);
            ctx.strokeStyle = major ? GridLines.MAJOR : GridLines.MINOR;
            ctx.lineWidth = lineWidth;
            ctx.beginPath();
            if (vertical) {
                ctx.moveTo(pos, 0);
                ctx.lineTo(pos, height);
            } else {
                ctx.moveTo(0, pos);
                ctx.lineTo(width, pos);
            }
            ctx.stroke();
        }
    };

    strokeAxis(originX, width, true);
    strokeAxis(originY, height, false);
}

type InfiniteGridProps = {
    /**
     * SVG content in world coordinates (world px, origin at the center of
     * cell (0,0)). Drawn above the grid with the same pan and zoom.
     */
    children?: ReactNode;
    /** Called with the pointer's position on the map as it moves, and null when it leaves. */
    onHover?: (position: Position | null) => void;
    /**
     * Called when the canvas is left-clicked without panning, with the cell
     * clicked, the pointer's position in the viewport, the element that was
     * pressed (a child SVG element that takes pointer events, else the canvas),
     * and the pointer's position on the map.
     */
    onCellClick?: (point: Point, client: { x: number; y: number }, target: Element, position: Position) => void;
    /** Called on right-click; the browser's context menu is suppressed when set. */
    onRightClick?: () => void;
    /** CSS cursor over the canvas. */
    cursor?: string;
    showGrid: boolean;
};

export default function InfiniteGrid({
    children,
    onHover,
    onCellClick,
    onRightClick,
    cursor,
    showGrid,
}: InfiniteGridProps): JSX.Element {
    const containerRef = useRef<HTMLDivElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const [size, setSize] = useState({ width: 0, height: 0 });
    const [view, setView] = useState<Viewport>({ panX: 0, panY: 0, zoom: 0.5 });
    const dragRef = useRef<{
        pointerId: number;
        startX: number;
        startY: number;
        lastX: number;
        lastY: number;
        /** Whether the pointer has moved far enough to count as a pan. */
        panning: boolean;
        /** Element under the pointer when it was pressed, before capture retargets events. */
        target: Element;
    } | null>(null);

    /** The position on the map, in cells, under a viewport position. */
    const positionAt = (clientX: number, clientY: number): Position | null => {
        const el = containerRef.current;
        if (!el) return null;
        const rect = el.getBoundingClientRect();
        const worldX = (clientX - rect.left - rect.width / 2 - view.panX) / view.zoom;
        const worldY = (clientY - rect.top - rect.height / 2 - view.panY) / view.zoom;
        // Cell (x, y) is centered on world (x * CELL_PX, y * CELL_PX).
        return { x: worldX / CELL_PX, y: worldY / CELL_PX };
    };

    // Track container size.
    useEffect(() => {
        const el = containerRef.current;
        if (!el) return;
        const observer = new ResizeObserver(([entry]) => {
            const { width, height } = entry.contentRect;
            setSize({ width, height });
        });
        observer.observe(el);
        return () => observer.disconnect();
    }, []);

    // Redraw whenever size or viewport changes.
    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas || size.width === 0 || size.height === 0) return;
        const dpr = window.devicePixelRatio || 1;
        canvas.width = Math.round(size.width * dpr);
        canvas.height = Math.round(size.height * dpr);
        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        if (showGrid && view.zoom >= 0.25) {
            drawGrid(ctx, size.width, size.height, view);
        }
    }, [showGrid, size, view]);

    // Wheel zoom, anchored at the cursor. Registered natively so it can be
    // non-passive and call preventDefault (React's onWheel is passive).
    useEffect(() => {
        const el = containerRef.current;
        if (!el) return;
        const onWheel = (e: WheelEvent) => {
            e.preventDefault();
            const rect = el.getBoundingClientRect();
            // Cursor position relative to the canvas center.
            const cx = e.clientX - rect.left - rect.width / 2;
            const cy = e.clientY - rect.top - rect.height / 2;
            // Scroll up (negative deltaY) zooms in.
            const factor = Math.exp(-e.deltaY * ZOOM_SENSITIVITY);
            setView((v) => {
                const zoom = clamp(v.zoom * factor, MIN_ZOOM, MAX_ZOOM);
                const ratio = zoom / v.zoom;
                // Keep the world point under the cursor fixed.
                return {
                    zoom,
                    panX: cx - (cx - v.panX) * ratio,
                    panY: cy - (cy - v.panY) * ratio,
                };
            });
        };
        el.addEventListener("wheel", onWheel, { passive: false });
        return () => el.removeEventListener("wheel", onWheel);
    }, []);

    const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
        if (e.button !== 0) return; // left click only
        e.currentTarget.setPointerCapture(e.pointerId);
        dragRef.current = {
            pointerId: e.pointerId,
            startX: e.clientX,
            startY: e.clientY,
            lastX: e.clientX,
            lastY: e.clientY,
            panning: false,
            target: e.target as Element,
        };
    };

    const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
        onHover?.(positionAt(e.clientX, e.clientY));
        const drag = dragRef.current;
        if (!drag || drag.pointerId !== e.pointerId) return;
        if (!drag.panning && Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) < CLICK_SLOP_PX) {
            return;
        }
        drag.panning = true;
        const dx = e.clientX - drag.lastX;
        const dy = e.clientY - drag.lastY;
        drag.lastX = e.clientX;
        drag.lastY = e.clientY;
        setView((v) => ({ ...v, panX: v.panX + dx, panY: v.panY + dy }));
    };

    const endDrag = (e: PointerEvent<HTMLDivElement>) => {
        const drag = dragRef.current;
        if (drag?.pointerId !== e.pointerId) return;
        dragRef.current = null;
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
            e.currentTarget.releasePointerCapture(e.pointerId);
        }
        if (e.type === "pointerup" && !drag.panning && onCellClick) {
            const position = positionAt(e.clientX, e.clientY);
            if (position) {
                onCellClick(cellAt(position), { x: e.clientX, y: e.clientY }, drag.target, position);
            }
        }
    };

    const onContextMenu = (e: MouseEvent<HTMLDivElement>) => {
        if (!onRightClick) return;
        e.preventDefault();
        onRightClick();
    };

    return (
        <div
            ref={containerRef}
            className="infinite-grid"
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
            onPointerLeave={() => onHover?.(null)}
            onContextMenu={onContextMenu}
            style={{
                position: "relative",
                width: "100%",
                height: "100%",
                overflow: "hidden",
                touchAction: "none",
                userSelect: "none",
                background: Color.WHITE,
                cursor,
            }}
        >
            <canvas
                ref={canvasRef}
                style={{ display: "block", width: "100%", height: "100%" }}
            />
            <svg
                width={size.width}
                height={size.height}
                style={{
                    position: "absolute",
                    inset: 0,
                    overflow: "hidden",
                    // Let drags fall through to the container for panning. Content that
                    // turns pointer events back on still bubbles its presses to the
                    // container, which pans as usual and reports the pressed element on click.
                    pointerEvents: "none",
                }}
            >
                <g
                    transform={`translate(${size.width / 2 + view.panX} ${size.height / 2 + view.panY}) scale(${view.zoom})`}
                >
                    {children}
                </g>
            </svg>
        </div>
    );
}
