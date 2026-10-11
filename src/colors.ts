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
} as const;

export type NYCTColor = keyof typeof NYCT;
