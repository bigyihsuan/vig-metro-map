import type { ReactNode } from "react";
import type { SidebarPanel } from "../components/Sidebar";
import type { MapDocument } from "../model/document";
import type { Point, Position } from "../model/point";
import type { BigBulletRef } from "../model/service";

/**
 * Editor tools, selectable from the sidebar, except Add Bullet, which a
 * station's inspector starts, as it does Move Anchor. An inspector can also start Move and Rotate for
 * its station or group. Service is started by a service in the sidebar's list,
 * and its dialog starts Add Big Bullet. A transfer's inspector starts
 * Add Transfer to add a branch, or Add Blob to add a station. Editor state, not map content.
 * Exactly one tool is active. Inspect is the default: deselecting any other
 * tool returns to it, except Add Big Bullet, which returns to Service.
 */
export const Tool = {
    INSPECT: "inspect",
    ADD_BULLET: "addBullet",
    ADD_STATION: "addStation",
    ADD_TRANSFER: "addTransfer",
    ADD_BLOB: "addBlob",
    SERVICE: "service",
    ADD_BIG_BULLET: "addBigBullet",
    MOVE: "move",
    ROTATE: "rotate",
    MOVE_ANCHOR: "moveAnchor",
    DELETE: "delete",
} as const;
export type Tool = (typeof Tool)[keyof typeof Tool];

/** Modifier keys held down right now. Add more here as tools need them. */
export type ModifierKeys = {
    shift: boolean;
};

/** What App hands every tool hook. */
export type ToolContext = {
    /** Whether this tool is the active one. Inactive tools should render nothing. */
    active: boolean;
    document: MapDocument;
    /** Applies a change to the document. */
    updateDocument: (update: (doc: MapDocument) => MapDocument) => void;
    /** Grid cell under the pointer, or null when the pointer is off the grid. */
    hoverCell: Point | null;
    /** Exactly where on the map the pointer is, or null when it is off the grid. */
    hoverPosition: Position | null;
    modifiers: ModifierKeys;
};

/** What a tool hook gives back for App to wire into the grid and workspace. */
export type ToolController = {
    /**
     * Called when the grid is clicked, with the cell clicked, the pointer's
     * position in the viewport, the element pressed, and exactly where on the map it was.
     */
    onCellClick?: (point: Point, client: { x: number; y: number }, target: Element, position: Position) => void;
    /** CSS cursor for the grid while this tool is active. */
    cursor?: string;
    /** Whether clickable map elements show a pointer cursor, as things to pick. */
    pickElements?: boolean;
    /** IDs of stations the tool draws itself in `gridLayer`, left out of the document's own drawing. */
    hiddenStations?: readonly string[];
    /** A big bullet the tool draws itself in `gridLayer`, left out likewise. */
    hiddenBigBullet?: BigBulletRef;
    /**
     * The document as it would be with the tool's change in progress. Lines and
     * transfers are drawn from it, so that they stay joined to bullets the tool is moving.
     */
    preview?: MapDocument | null;
    /** SVG content drawn in grid space, above the document's own content. */
    gridLayer?: ReactNode;
    /** HTML content drawn over the workspace, such as pop-up editors. */
    overlay?: ReactNode;
    /**
     * Directions for the tool's current state, one line each, shown in a
     * snackbar at the bottom of the screen while the tool is in that state.
     */
    hint?: readonly string[];
    /** Whether a pop-up of the tool's is open, so Escape closes it rather than leaving the tool. */
    popupOpen?: boolean;
    /**
     * Leaves the mode the tool is in, but not the tool. While given, Escape and right-clicking do this instead of leaving the tool.
     */
    exitMode?: () => void;
    /** A dialog shown over the sidebar, opening the sidebar while it is shown. */
    sidebarPanel?: SidebarPanel | null;
};
