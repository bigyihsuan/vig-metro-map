import Box from "@mui/material/Box";
import Divider from "@mui/material/Divider";
import Drawer from "@mui/material/Drawer";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import type { JSX } from "react/jsx-runtime";

export const SIDEBAR_DEFAULT_WIDTH = 260;
export const SIDEBAR_MIN_WIDTH = 180;
export const SIDEBAR_MAX_WIDTH = 600;
/** Width (px) of the invisible grab area straddling the sidebar's right edge. */
const HANDLE_PX = 8;
/** Width change per arrow-key press on the focused handle. */
const KEYBOARD_STEP_PX = 16;

const clampWidth = (w: number) => Math.min(SIDEBAR_MAX_WIDTH, Math.max(SIDEBAR_MIN_WIDTH, w));

type SidebarProps = {
    title?: string;
    children?: ReactNode;
};

/**
 * Left-hand tool panel. Sits in the app's flex row beside the map workspace,
 * so the workspace (and its canvas) shrinks to fit rather than sliding under it.
 * Its width can be changed by dragging its right edge.
 */
export default function Sidebar({ title = "Tools", children }: SidebarProps): JSX.Element {
    const [width, setWidth] = useState(SIDEBAR_DEFAULT_WIDTH);
    const [dragging, setDragging] = useState(false);
    /** Pointer x and sidebar width at the start of the current drag. */
    const dragStart = useRef<{ x: number; width: number } | null>(null);

    const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
        if (e.button !== 0) return;
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        dragStart.current = { x: e.clientX, width };
        setDragging(true);
    };

    const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
        const start = dragStart.current;
        if (!start) return;
        setWidth(clampWidth(start.width + e.clientX - start.x));
    };

    const endDrag = (e: PointerEvent<HTMLDivElement>) => {
        if (!dragStart.current) return;
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
            e.currentTarget.releasePointerCapture(e.pointerId);
        }
        dragStart.current = null;
        setDragging(false);
    };

    const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
        let next: number | null = null;
        if (e.key === "ArrowLeft") next = width - KEYBOARD_STEP_PX;
        else if (e.key === "ArrowRight") next = width + KEYBOARD_STEP_PX;
        else if (e.key === "Home") next = SIDEBAR_MIN_WIDTH;
        else if (e.key === "End") next = SIDEBAR_MAX_WIDTH;
        if (next === null) return;
        e.preventDefault();
        setWidth(clampWidth(next));
    };

    return (
        <Box sx={{ position: "relative", display: "flex", flexShrink: 0, width }}>
            <Drawer
                variant="permanent"
                anchor="left"
                sx={{
                    width: "100%",
                    "& .MuiDrawer-paper": {
                        width: "100%",
                        // Keep the paper in normal flow instead of MUI's default `position: fixed`.
                        position: "relative",
                        boxSizing: "border-box",
                    },
                }}
            >
                <Box sx={{ px: 2, py: 1.5 }}>
                    <Typography variant="h6" component="h2" noWrap>
                        {title}
                    </Typography>
                </Box>
                <Divider />
                <Stack sx={{ flex: 1, overflowY: "auto" }} divider={<Divider flexItem />}>
                    {children}
                </Stack>
            </Drawer>

            <Box
                role="separator"
                aria-orientation="vertical"
                aria-label="Resize sidebar"
                aria-valuenow={width}
                aria-valuemin={SIDEBAR_MIN_WIDTH}
                aria-valuemax={SIDEBAR_MAX_WIDTH}
                tabIndex={0}
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={endDrag}
                onPointerCancel={endDrag}
                onKeyDown={onKeyDown}
                sx={{
                    position: "absolute",
                    top: 0,
                    bottom: 0,
                    right: -HANDLE_PX / 2,
                    width: HANDLE_PX,
                    zIndex: (theme) => theme.zIndex.drawer + 1,
                    cursor: "col-resize",
                    touchAction: "none",
                    outline: "none",
                    // Thin visible line centered in the grab area, shown on hover/drag/focus.
                    "&::after": {
                        content: '""',
                        position: "absolute",
                        top: 0,
                        bottom: 0,
                        left: HANDLE_PX / 2 - 1,
                        width: 2,
                        bgcolor: "primary.main",
                        opacity: dragging ? 1 : 0,
                        transition: "opacity 120ms",
                    },
                    "&:hover::after, &:focus-visible::after": { opacity: 1 },
                }}
            />

            {/* While dragging, keep the resize cursor and block text selection everywhere. */}
            {dragging && (
                <Box
                    sx={{
                        position: "fixed",
                        inset: 0,
                        zIndex: (theme) => theme.zIndex.drawer,
                        cursor: "col-resize",
                        userSelect: "none",
                    }}
                />
            )}
        </Box>
    );
}

type SidebarSectionProps = {
    label: string;
    children?: ReactNode;
};

/** A labelled group of related tools inside the sidebar. */
export function SidebarSection({ label, children }: SidebarSectionProps): JSX.Element {
    return (
        <Box component="section" sx={{ px: 2, py: 1.5 }}>
            <Typography
                variant="overline"
                component="h3"
                sx={{ display: "block", color: "text.secondary", lineHeight: 2 }}
            >
                {label}
            </Typography>
            {children}
        </Box>
    );
}
