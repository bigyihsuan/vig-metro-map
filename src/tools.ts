/**
 * Editor tools selectable from the sidebar. Editor state, not map content.
 * At most one tool is active; null means "no tool selected".
 */
export const Tool = {
    ADD_BULLET: "addBullet",
} as const;
export type Tool = (typeof Tool)[keyof typeof Tool];
