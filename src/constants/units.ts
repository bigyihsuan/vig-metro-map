export const U_PX = 48;
export const P_PX = U_PX / 8;
export const CELL_PX = U_PX + P_PX;

export const LINE_WIDTH = U_PX;
/** Width of thin transfer lines, within a station and between stations. */
export const THIN_TRANSFER_WIDTH = P_PX;
/** Width of the dots of dotted transfers between stations. */
export const DOTTED_TRANSFER_WIDTH = 2 * P_PX;
/** From the edge of a bullet to the outline of the blob transfer around it. */
export const BLOB_PADDING = P_PX;
/** Width of the outline of blob transfers. */
export const BLOB_OUTLINE = P_PX / 2;
/** How far a blob transfer goes to each side of the middle of its bullets, with its outline. */
export const BLOB_HALF_WIDTH = U_PX / 2 + BLOB_PADDING + BLOB_OUTLINE;
/** Width of each stripe of a striped line, across the stripe. */
export const STRIPE_WIDTH = P_PX;
