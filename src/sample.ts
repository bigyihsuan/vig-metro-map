import { Color } from "./constants/colors";
import { createBulletAppearance } from "./model/bullet";
import { type MapDocument, createMapDocument } from "./model/document";
import { createStation } from "./model/station";

/** Placeholder content until documents can be loaded or edited. */
export const SAMPLE_DOCUMENT: MapDocument = createMapDocument(
    [
        createStation(
            {
                name: "34 St–Penn Station",
                point: {
                    x: -2,
                    y: -5,
                },
                align: {
                    horizontal: "right",
                    vertical: "top",
                },
            },
            [
                createBulletAppearance({ x: -1, y: -5 }, "A", { color: Color.BLACK }),
                createBulletAppearance({ x: 0, y: -5 }, "C", { color: Color.BLACK }),
                createBulletAppearance({ x: 1, y: -5 }, "E", { color: Color.BLACK }),
            ],
        ),
        createStation(
            {
                name: "23 St",
                point: {
                    x: -2,
                    y: -2,
                },
                align: {
                    horizontal: "right",
                    vertical: "top",
                },
            },
            [
                // createBulletAppearance({ x: -1, y: -2 }, "A", { color: Color.BLACK }),
                createBulletAppearance({ x: 0, y: -2 }, "C", { color: Color.BLACK }),
                createBulletAppearance({ x: 1, y: -2 }, "E", { color: Color.BLACK }),
            ],
        ),
        createStation(
            {
                name: "Chambers St",
                point: {
                    x: -2,
                    y: 1,
                },
                align: {
                    horizontal: "right",
                    vertical: "top",
                },
            },
            [
                createBulletAppearance({ x: -1, y: 1 }, "A", { color: Color.BLACK }),
                createBulletAppearance({ x: 0, y: 1 }, "C", { color: Color.BLACK }),
                // createBulletAppearance({ x: 1, y: 1 }, "E", { color: Color.BLACK }),
            ],
        ),
        createStation(
            {
                name: "World Trade Center",
                point: {
                    x: 2,
                    y: 4,
                },
                align: {
                    horizontal: "left",
                    vertical: "top",
                },
            },
            [
                // createBulletAppearance({ x: -1, y: 4 }, "A", { color: Color.BLACK }),
                // createBulletAppearance({ x: 0, y: 4 }, "C", { color: Color.BLACK }),
                createBulletAppearance({ x: 1, y: 4 }, "E", { color: Color.BLACK }),
            ],
        ),
        createStation(
            {
                name: "Hoyt Schemerhorn",
                point: {
                    x: -2,
                    y: 7,
                },
                align: {
                    horizontal: "right",
                    vertical: "top",
                },
            },
            [
                createBulletAppearance({ x: -1, y: 7 }, "A", { color: Color.BLACK }),
                // createBulletAppearance({ x: 0, y: 7 }, "C", { color: Color.BLACK }),
                // createBulletAppearance({ x: 1, y: 7 }, "E", { color: Color.BLACK }),
            ],
        ),
        // A diagonal trunk. The local stop has only the 6, but is anchored to the 4's
        // track like its neighbors, so its 6 is in line with theirs.
        createStation(
            {
                name: "125 St",
                point: {
                    x: 11,
                    y: -4,
                },
                align: {
                    horizontal: "right",
                    vertical: "top",
                },
            },
            [
                createBulletAppearance({ x: 12, y: -4 }, "4", { color: Color.BLACK }),
                createBulletAppearance({ x: 13, y: -5 }, "5", { color: Color.BLACK }),
                createBulletAppearance({ x: 14, y: -6 }, "6", { color: Color.BLACK }),
            ],
        ),
        createStation(
            {
                name: "116 St",
                point: {
                    x: 14,
                    y: -1,
                },
                align: {
                    horizontal: "right",
                    vertical: "top",
                },
            },
            [createBulletAppearance({ x: 17, y: -3 }, "6", { color: Color.BLACK })],
            undefined,
            { x: 15, y: -1 },
        ),
        createStation(
            {
                name: "86 St",
                point: {
                    x: 17,
                    y: 2,
                },
                align: {
                    horizontal: "right",
                    vertical: "top",
                },
            },
            [
                createBulletAppearance({ x: 18, y: 2 }, "4", { color: Color.BLACK }),
                createBulletAppearance({ x: 19, y: 1 }, "5", { color: Color.BLACK }),
                createBulletAppearance({ x: 20, y: 0 }, "6", { color: Color.BLACK }),
            ],
        ),
    ],
    [],
    [
        {
            symbol: "A",
            color: Color.BLUE,
        },
        {
            symbol: "C",
            color: Color.BLUE,
        },
        {
            symbol: "E",
            color: Color.BLUE,
        },
        {
            symbol: "4",
            color: Color.GREEN,
        },
        {
            symbol: "5",
            color: Color.RED,
        },
        {
            symbol: "6",
            color: Color.PURPLE,
        },
    ],
);
