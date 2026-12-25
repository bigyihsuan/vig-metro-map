import { Color } from "../constants/colors";
import { createBulletAppearance as bullet } from "../model/bullet";
import { type MapDocument, createMapDocument } from "../model/document";
import { createStation, createStationLabel } from "../model/station";

/** Placeholder content until documents can be loaded or edited. */
export const SAMPLE_DOCUMENT: MapDocument = createMapDocument(
    [
        createStation(
            createStationLabel(
                "North",
                { x: 0, y: -7 },
                {
                    horizontal: "center",
                    vertical: "middle",
                },
            ),
            [
                bullet({ x: 0, y: -6 }),
                bullet({ x: 0, y: -5 }),
                bullet({ x: 0, y: -4 }),
                bullet({ x: 0, y: -3 }),
                bullet({ x: 0, y: -2 }),
                bullet({ x: 0, y: -1 }),
            ],
        ),
        createStation(
            createStationLabel(
                "East",
                { x: 7, y: 0 },
                {
                    horizontal: "left",
                    vertical: "middle",
                },
            ),
            [
                bullet({ x: 6, y: 0 }),
                bullet({ x: 5, y: 0 }),
                bullet({ x: 4, y: 0 }),
                bullet({ x: 3, y: 0 }),
                bullet({ x: 2, y: 0 }),
                bullet({ x: 1, y: 0 }),
            ],
        ),
        createStation(
            createStationLabel(
                "South",
                { x: 0, y: 7 },
                {
                    horizontal: "center",
                    vertical: "middle",
                },
            ),
            [
                bullet({ x: 0, y: 6 }),
                bullet({ x: 0, y: 5 }),
                bullet({ x: 0, y: 4 }),
                bullet({ x: 0, y: 3 }),
                bullet({ x: 0, y: 2 }),
                bullet({ x: 0, y: 1 }),
            ],
        ),
        createStation(
            createStationLabel(
                "West",
                { x: -7, y: 0 },
                {
                    horizontal: "right",
                    vertical: "middle",
                },
            ),
            [
                bullet({ x: -6, y: 0 }),
                bullet({ x: -5, y: 0 }),
                bullet({ x: -4, y: 0 }),
                bullet({ x: -3, y: 0 }),
                bullet({ x: -2, y: 0 }),
                bullet({ x: -1, y: 0 }),
            ],
        ),
    ],
    [],
    [
        {
            symbol: "1",
            color: Color.BLUE,
            name: "1",
        },
        {
            symbol: "2",
            color: Color.ORANGE,
            name: "2",
        },
        {
            symbol: "3",
            color: Color.LIME,
            name: "3",
        },
        {
            symbol: "4",
            color: Color.RED,
            name: "4",
        },
        {
            symbol: "5",
            color: Color.GREEN,
            name: "5",
        },
        {
            symbol: "6",
            color: Color.PURPLE,
            name: "6",
        },
    ],
);
