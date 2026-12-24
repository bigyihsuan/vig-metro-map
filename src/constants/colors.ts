export const NYCT = {
    BLUE: "#007ec5",
    ORANGE: "#f18402",
    LIME: "#72b030",
    BROWN: "#a7752a",
    GRAY: "#959797",
    YELLOW: "#ffd200",
    RED: "#e70b40",
    GREEN: "#009862",
    PURPLE: "#af378a",
    LIGHT_BLUE: "#8ba6d0",
    DARK_BLUE: "#00529f",
    LIGHT_GRAY: "#bdbbbc",
    TURQUOISE: "#00add0",
} as const;

export const Color = {
    BLACK: "#000000",
    WHITE: "#ffffff",
    ...NYCT,
} as const;

export const NYCTTextColor = {
    BLUE: Color.WHITE,
    ORANGE: Color.WHITE,
    LIME: Color.WHITE,
    BROWN: Color.WHITE,
    GRAY: Color.WHITE,
    YELLOW: Color.BLACK,
    RED: Color.WHITE,
    GREEN: Color.WHITE,
    PURPLE: Color.WHITE,
    LIGHT_BLUE: Color.BLACK,
    DARK_BLUE: Color.WHITE,
    LIGHT_GRAY: Color.BLACK,
    TURQUOISE: Color.WHITE,
} as const satisfies Record<keyof typeof NYCT, string>;

export const GridLines = {
    MINOR: "#d4d4d4",
    MAJOR: "#d4d4d4",
} as const;

export type NYCTColor = keyof typeof NYCT;
export type Color = keyof typeof Color;
export type GridLines = keyof typeof GridLines;
