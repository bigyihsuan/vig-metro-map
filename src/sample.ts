import { Color } from "./constants/colors";
import { createBulletAppearance } from "./model/bullet";
import { type MapDocument, createMapDocument } from "./model/document";
import { createStation } from "./model/station";

/** Placeholder content until documents can be loaded or edited. */
export const SAMPLE_DOCUMENT: MapDocument = createMapDocument([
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
]);
