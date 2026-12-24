import { Color } from "./colors";
import { createBulletAppearance } from "./model/bullet";
import { type MapDocument, createMapDocument } from "./model/document";
import { createStation } from "./model/station";

/** Placeholder content until documents can be loaded or edited. */
export const SAMPLE_DOCUMENT: MapDocument = createMapDocument([
    createStation(
        {
            name: "34 St–Penn Station",
            point: {
                x: -1,
                y: -5,
            },
            align: {
                horizontal: "right",
                vertical: "top",
            },
        },
        [
            createBulletAppearance({ x: 0, y: -5 }, "A", { color: Color.BLACK }),
            createBulletAppearance({ x: 1, y: -5 }, "C", { color: Color.BLACK }),
            createBulletAppearance({ x: 2, y: -5 }, "E", { color: Color.BLACK }),
        ],
    ),
    createStation(
        {
            name: "23 St",
            point: {
                x: -1,
                y: 0,
            },
            align: {
                horizontal: "right",
                vertical: "top",
            },
        },
        [
            // createBulletAppearance({ x: 0, y: 0 }, "A", { color: Color.BLACK }),
            createBulletAppearance({ x: 1, y: 0 }, "C", { color: Color.BLACK }),
            createBulletAppearance({ x: 2, y: 0 }, "E", { color: Color.BLACK }),
        ],
    ),
    createStation(
        {
            name: "Chambers St",
            point: {
                x: -1,
                y: 5,
            },
            align: {
                horizontal: "right",
                vertical: "top",
            },
        },
        [
            createBulletAppearance({ x: 0, y: 5 }, "A", { color: Color.BLACK }),
            createBulletAppearance({ x: 1, y: 5 }, "C", { color: Color.BLACK }),
            // createBulletAppearance({ x: 2, y: 5 }, "E", { color: Color.BLACK }),
        ],
    ),
    createStation(
        {
            name: "World Trade Center",
            point: {
                x: -1,
                y: 10,
            },
            align: {
                horizontal: "right",
                vertical: "top",
            },
        },
        [
            // createBulletAppearance({ x: 0, y: 10 }, "A", { color: Color.BLACK }),
            // createBulletAppearance({ x: 1, y: 10 }, "C", { color: Color.BLACK }),
            createBulletAppearance({ x: 2, y: 10 }, "E", { color: Color.BLACK }),
        ],
    ),
]);
