export const APP_NAME = "Viginelli Map Maker";

export const STR_TOOL_EXIT = "Right click or press Escape to exit.";
export const STR_TOOL_EXIT_POPUP = "Right click or press Escape to exit this popup.";

export const STR_MOVE_START = "Click on an element to start moving it.";
export const STR_MOVE_START_SHIFT = "Shift-click to move entire stations.";
export const STR_MOVE_DURING = "Click on a cell to place.";
export const STR_MOVE_DURING_BULLET = "Swap bullets by placing on top of another bullet.";

export const STR_ANCHOR_START = "Click along the station to place its anchor.";

export const STR_ROTATE_START = "Click on a station to rotate it.";
export const STR_ROTATE_START_SHIFT = "Shift-click to add or remove stations.";
export const STR_ROTATE_PIVOT = "Click on a cell to set the pivot point.";
export const STR_ROTATE_DURING = "Click on a cell to place.";

export const STR_DELETE_START = "Click on a bullet, big bullet, line, transfer or station label to delete it.";
export const STR_DELETE_BLOCKED = "This bullet holds its station's shape together, so it cannot be deleted.";

export const STR_SERVICE_START = "Click on a bullet to start a line of this service.";
export const STR_SERVICE_END =
    "Click on another bullet to end the line. Bullets it is drawn over take the service's symbol.";
export const STR_FLIP = "Press F to flip the turn.";

export const STR_TRANSFER_START = "Click on a bullet to start a transfer, or on a transfer to add a branch to it.";
export const STR_TRANSFER_END =
    "Click on a bullet of another station to end the transfer, or on a transfer to join it as a branch.";
export const STR_TRANSFER_VIA = "Click on an empty cell first to route it through there.";
export const STR_DOTTED_START = "Click on a bullet to start a dotted transfer.";
export const STR_DOTTED_END = "Click on a bullet of another station to end the dotted transfer.";
export const STR_DOTTED_VIA = "Click on an empty cell first to bend it through there.";
export const STR_DOTTED_FLIP = "Press F to flip the curve.";
export const STR_TRANSFER_BRANCH = "Click on a bullet of another station to join it to the transfer.";

export const STR_BLOB_START = "Click on a station to start a blob.";
export const STR_BLOB_JOIN = "Click on another station to join it to the blob.";
export const STR_BLOB_NEXT = "Click on an empty cell to start another blob.";

export const STR_BIG_BULLET_START = "Click on a cell to place the big bullet.";

export const STR_STATION_START = "Click on a cell to add the station label.";
export const STR_STATION_LABEL = "Enter station name and text anchor position.";
export const STR_STATION_BULLET = "Click cells to add bullets.";

export const EXPORT_FILE_NAME = "metro-map.json";
export const STR_IMPORT_REPLACE =
    "The map has changes that have not been exported. Importing this file discards them. This cannot be undone.";
export const STR_NEW_MAP =
    "The map has changes that have not been exported. Creating a new map will discard the current one. This cannot be undone.";
export const STR_IMPORT_UNREADABLE = "The file could not be read.";

/** A station's name on one line; its line breaks are only for the map. */
export const singleLine = (name: string): string => name.replace(/\s*\n\s*/g, " ");

/** A number of things, such as "1 line" or "2 lines". */
export const countOf = (n: number, noun: string): string => `${n} ${noun}${n === 1 ? "" : "s"}`;
