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
                createBulletAppearance({ x: -1, y: -5 }, "", { color: Color.BLACK }),
                createBulletAppearance({ x: 0, y: -5 }, "", { color: Color.BLACK }),
                createBulletAppearance({ x: 1, y: -5 }, "", { color: Color.BLACK }),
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
                // createBulletAppearance({ x: -1, y: -2 }, "", { color: Color.BLACK }),
                createBulletAppearance({ x: 0, y: -2 }, "", { color: Color.BLACK }),
                createBulletAppearance({ x: 1, y: -2 }, "", { color: Color.BLACK }),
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
                createBulletAppearance({ x: -1, y: 1 }, "", { color: Color.BLACK }),
                createBulletAppearance({ x: 0, y: 1 }, "", { color: Color.BLACK }),
                // createBulletAppearance({ x: 1, y: 1 }, "", { color: Color.BLACK }),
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
                // createBulletAppearance({ x: -1, y: 4 }, "", { color: Color.BLACK }),
                // createBulletAppearance({ x: 0, y: 4 }, "", { color: Color.BLACK }),
                createBulletAppearance({ x: 1, y: 4 }, "", { color: Color.BLACK }),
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
                createBulletAppearance({ x: -1, y: 7 }, "", { color: Color.BLACK }),
                // createBulletAppearance({ x: 0, y: 7 }, "", { color: Color.BLACK }),
                // createBulletAppearance({ x: 1, y: 7 }, "", { color: Color.BLACK }),
            ],
        ),
    ],
    [],
    [
        {
            symbol: "A",
            color: Color.BLUE,
            name: "Eighth Avenue Express",
        },
        {
            symbol: "C",
            color: Color.ORANGE,
            name: "Eighth Avenue Local (Euclid Ave)",
        },
        {
            symbol: "E",
            color: Color.LIME,
            name: "Eighth Avenue Local (Jamaica)",
        },
    ],
);
