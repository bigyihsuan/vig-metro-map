import ChevronLeftIcon from "@mui/icons-material/ChevronLeft";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import CloseIcon from "@mui/icons-material/Close";
import AppBar from "@mui/material/AppBar";
import Backdrop from "@mui/material/Backdrop";
import Box from "@mui/material/Box";
import Divider from "@mui/material/Divider";
import Drawer from "@mui/material/Drawer";
import IconButton from "@mui/material/IconButton";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Toolbar from "@mui/material/Toolbar";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import { useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import type { JSX } from "react/jsx-runtime";

export const SIDEBAR_DEFAULT_WIDTH = 320;
/** Lower bound on the width, so the tools have room; a wider header raises it. */
const SIDEBAR_MIN_WIDTH = 320;
export const SIDEBAR_MAX_WIDTH = SIDEBAR_MIN_WIDTH * 2;
/** Width (px) of the invisible grab area straddling the sidebar's right edge. */
const HANDLE_PX = 8;
/** Width change per arrow-key press on the focused handle. */
const KEYBOARD_STEP_PX = 16;
/** How long (ms) the panel's drawer takes to slide out and back in when switching to another panel. */
const PANEL_SWITCH_DURATION = { exit: 100, enter: 150 };

const clamp = (w: number, min: number) => Math.min(SIDEBAR_MAX_WIDTH, Math.max(min, w));

/** A dialog shown in a drawer over the bottom half of the sidebar. */
export type SidebarPanel = {
    /**
     * Identifies what the dialog is about. When it changes, the drawer closes and
     * reopens with the new dialog, whose content starts afresh.
     */
    id: string;
    title: string;
    content: ReactNode;
    /** Called when the user closes the dialog: its close button, right-clicking away, or collapsing the sidebar. */
    onClose: () => void;
};

type SidebarProps = {
    title?: ReactNode;
    children?: ReactNode;
    /**
     * A dialog to show in a drawer over the tools. The sidebar is held open while it is
     * shown, and goes back to being collapsed afterwards if it was collapsed before.
     */
    panel?: SidebarPanel | null;
};

/**
 * Left-hand tool panel. Sits in the app's flex row beside the map workspace,
 * so the workspace (and its canvas) shrinks to fit rather than sliding under it.
 * Its width can be changed by dragging its right edge, down to the width its
 * header needs to show the whole title beside the collapse button, and it can be collapsed
 * out of the way; a floating button over the map's top-left corner reopens it.
 */
export default function Sidebar({ title = "Tools", children, panel = null }: SidebarProps): JSX.Element {
    /** Width the user asked for; shown clamped to the current minimum. */
    const [preferredWidth, setPreferredWidth] = useState(SIDEBAR_DEFAULT_WIDTH);
    /** Narrowest width that fits the header's title and chevron without truncation. */
    const [minWidth, setMinWidth] = useState(SIDEBAR_MIN_WIDTH);
    const width = clamp(preferredWidth, minWidth);
    const [dragging, setDragging] = useState(false);
    /** Whether the user has the sidebar expanded. A panel shows it regardless. */
    const [expanded, setExpanded] = useState(true);
    const open = expanded || panel !== null;
    /** Pointer x and sidebar width at the start of the current drag. */
    const dragStart = useRef<{ x: number; width: number } | null>(null);
    const toolbarRef = useRef<HTMLDivElement>(null);
    const titleRef = useRef<HTMLHeadingElement>(null);

    // The header needs the title's full text width plus whatever the toolbar
    // holds beside the title's box (padding, gap, chevron). The text is measured
    // with a Range, which gives its fractional width even while it is clipped:
    // the whole-pixel scrollWidth can round down and leave the title ellipsized.
    // Measured again whenever a web font finishes loading, since that changes
    // the text's width.
    useLayoutEffect(() => {
        const measure = () => {
            const toolbar = toolbarRef.current;
            const titleEl = titleRef.current;
            if (!toolbar || !titleEl) return;
            const range = document.createRange();
            range.selectNodeContents(titleEl);
            const textWidth = range.getBoundingClientRect().width;
            const besideTitle = toolbar.getBoundingClientRect().width - titleEl.getBoundingClientRect().width;
            setMinWidth(Math.max(SIDEBAR_MIN_WIDTH, Math.ceil(besideTitle + textWidth) + 1));
        };
        measure();
        document.fonts.addEventListener("loadingdone", measure);
        return () => document.fonts.removeEventListener("loadingdone", measure);
    }, [title]);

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
        setPreferredWidth(clamp(start.width + e.clientX - start.x, minWidth));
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
        else if (e.key === "Home") next = minWidth;
        else if (e.key === "End") next = SIDEBAR_MAX_WIDTH;
        if (next === null) return;
        e.preventDefault();
        setPreferredWidth(clamp(next, minWidth));
    };

    return (
        <Box
            sx={(theme) => ({
                position: "relative",
                display: "flex",
                flexShrink: 0,
                // The slot shrinks to nothing while collapsed, so the workspace takes the room.
                width: open ? width : 0,
                // No transition while dragging, or the edge would lag behind the pointer.
                transition: dragging
                    ? "none"
                    : theme.transitions.create("width", {
                          easing: open ? theme.transitions.easing.easeOut : theme.transitions.easing.sharp,
                          duration: open
                              ? theme.transitions.duration.enteringScreen
                              : theme.transitions.duration.leavingScreen,
                      }),
            })}
        >
            {/* Clips the paper while the slot narrows; the paper keeps its full width. */}
            <Box sx={{ display: "flex", width: "100%", overflow: "hidden" }}>
                <Drawer
                    variant="persistent"
                    anchor="left"
                    open={open}
                    sx={{
                        width,
                        flexShrink: 0,
                        // Only this drawer's own paper, not that of the panel's drawer inside it.
                        "& > .MuiDrawer-paper": {
                            width,
                            // Keep the paper in normal flow instead of MUI's default `position: fixed`.
                            position: "relative",
                            boxSizing: "border-box",
                            // Clips the panel while it slides in from below; the tools scroll by themselves.
                            overflow: "hidden",
                        },
                    }}
                >
                    {/* Static, so the bar sits at the top of the drawer and collapses with it. */}
                    <AppBar
                        position="static"
                        elevation={0}
                    >
                        <Toolbar
                            ref={toolbarRef}
                            variant="dense"
                            sx={{ gap: 1, pr: 1 }}
                        >
                            <Typography
                                ref={titleRef}
                                variant="h6"
                                component="h2"
                                noWrap
                                sx={{ flex: 1 }}
                            >
                                {title}
                            </Typography>
                            <Tooltip title="Collapse sidebar">
                                <IconButton
                                    aria-label="Collapse sidebar"
                                    size="small"
                                    color="inherit"
                                    onClick={() => {
                                        panel?.onClose();
                                        setExpanded(false);
                                    }}
                                >
                                    <ChevronLeftIcon fontSize="small" />
                                </IconButton>
                            </Tooltip>
                        </Toolbar>
                    </AppBar>
                    <Box sx={{ position: "relative", flex: 1, minHeight: 0, display: "flex" }}>
                        <Stack
                            sx={{ flex: 1, overflowY: "auto" }}
                            divider={<Divider flexItem />}
                            // Out of reach while a panel is open over it.
                            inert={panel !== null}
                        >
                            {children}
                        </Stack>
                        {/* Darkens the tools, but not the header, whose collapse button still works. */}
                        <Backdrop
                            open={panel !== null}
                            onContextMenu={(e) => {
                                e.preventDefault();
                                panel?.onClose();
                            }}
                            // Covers the tools instead of MUI's default `position: fixed`.
                            sx={{ position: "absolute" }}
                        />
                    </Box>
                    <SidebarPanelDrawer panel={panel} />
                </Drawer>
            </Box>

            {!open && (
                <Paper
                    elevation={3}
                    sx={{
                        position: "absolute",
                        top: 8,
                        left: 8,
                        zIndex: (theme) => theme.zIndex.drawer + 1,
                        borderRadius: "50%",
                    }}
                >
                    <Tooltip
                        title="Expand sidebar"
                        placement="right"
                    >
                        <IconButton
                            aria-label="Expand sidebar"
                            size="small"
                            onClick={() => setExpanded(true)}
                        >
                            <ChevronRightIcon fontSize="small" />
                        </IconButton>
                    </Tooltip>
                </Paper>
            )}

            {open && (
                <Box
                    role="separator"
                    aria-orientation="vertical"
                    aria-label="Resize sidebar"
                    aria-valuenow={width}
                    aria-valuemin={minWidth}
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
            )}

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

/**
 * A drawer over the bottom half of the sidebar, with a header and close button.
 * Slides up from the bottom when given a panel, and back down once it is gone.
 * When given a panel with another ID, it quickly slides down with the old one and up with the new.
 */
function SidebarPanelDrawer({ panel }: { panel: SidebarPanel | null }): JSX.Element {
    /** The panel in the drawer. Kept while the drawer slides out, whether to close or to switch to another panel. */
    const [shown, setShown] = useState(panel);
    /** Whether the drawer is switching panels: from when it starts to slide out until it is back in. */
    const [switching, setSwitching] = useState(false);

    const outdated = panel !== null && shown !== null && panel.id !== shown.id;
    if (outdated && !switching) setSwitching(true);
    if (panel && !outdated && panel !== shown) setShown(panel);

    const open = panel !== null && !outdated;

    return (
        <Drawer
            variant="persistent"
            anchor="bottom"
            open={open}
            transitionDuration={switching ? PANEL_SWITCH_DURATION : undefined}
            slotProps={{
                transition: {
                    onEntered: () => setSwitching(false),
                    onExited: () => {
                        // Makes way for the next panel, if there is one.
                        setShown(null);
                        if (!panel) setSwitching(false);
                    },
                },
                paper: {
                    role: "dialog",
                    "aria-labelledby": "sidebar-panel-title",
                    // Takes no input while sliding out.
                    inert: !open,
                    // Placed in the sidebar instead of MUI's default `position: fixed`.
                    sx: { position: "absolute", height: "66%" },
                },
            }}
        >
            {shown && (
                <>
                    <Box sx={{ display: "flex", alignItems: "center", gap: 1, pl: 2, pr: 1, py: 0.5 }}>
                        <Typography
                            id="sidebar-panel-title"
                            variant="subtitle1"
                            component="h3"
                            noWrap
                            sx={{ flex: 1 }}
                        >
                            {shown.title}
                        </Typography>
                        <Tooltip title="Close">
                            <IconButton
                                aria-label="Close"
                                size="small"
                                data-action="close"
                                onClick={shown.onClose}
                            >
                                <CloseIcon fontSize="small" />
                            </IconButton>
                        </Tooltip>
                    </Box>
                    <Divider />
                    <Box
                        key={shown.id}
                        sx={{ flex: 1, minHeight: 0, overflowY: "auto" }}
                    >
                        {shown.content}
                    </Box>
                </>
            )}
        </Drawer>
    );
}

type SidebarSectionProps = {
    label: string;
    children?: ReactNode;
};

/** A labelled group of related tools inside the sidebar. */
export function SidebarSection({ label, children }: SidebarSectionProps): JSX.Element {
    return (
        <Box
            component="section"
            sx={{ px: 2, py: 1.5 }}
        >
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
