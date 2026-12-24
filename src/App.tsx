import Stack from "@mui/material/Stack";
import ToggleButton from "@mui/material/ToggleButton";
import { useKeyModifier } from "@reactuses/core";
import clsx from "clsx";
import { Fragment, useEffect, useState } from "react";
import { v4 as uuidv4 } from "uuid";
import type { JSX } from "react/jsx-runtime";
import "./App.css";
import { Color } from "./colors";
import InfiniteGrid from "./components/InfiniteGrid";
import Sidebar, { SidebarSection } from "./components/Sidebar";
import StationView from "./components/Station";
import { createBulletAppearance } from "./model/bullet";
import { createStation } from "./model/station";
import { createMapDocument, type MapDocument } from "./model/document";
import type { Point } from "./model/point";
import { stationsSelection } from "./model/selection";
import useAddBulletTool, { type AddBulletTarget } from "./tools/addBullet/useAddBulletTool";
import useAddStationTool from "./tools/addStation/useAddStationTool";
import useInspectTool from "./tools/inspect/useInspectTool";
import useMoveTool from "./tools/move/useMoveTool";
import useRotateTool from "./tools/rotate/useRotateTool";
import { Tool, type ToolContext, type ToolController } from "./tools/tool";
import { ThemeProvider } from "@mui/material/styles";
import { theme } from "./theme";
import { APP_NAME } from "./strings";

/** Placeholder content until documents can be loaded or edited. */
const SAMPLE_DOCUMENT: MapDocument = createMapDocument([
    createStation(
        {
            name: "34 St\nPenn\nStation",
            point: {
                x: -2,
                y: 0,
            },
        },
        [
            createBulletAppearance({ x: 0, y: 0 }, "A", { color: Color.BLACK }),
            createBulletAppearance({ x: 1, y: 0 }, "C", { color: Color.BLACK }),
            createBulletAppearance({ x: 2, y: 0 }, "E", { color: Color.BLACK }),
        ],
    ),
    createStation(
        {
            name: "4 Av-9 St",
            point: {
                x: -3,
                y: 3,
            },
        },
        [
            createBulletAppearance({ x: 0, y: 3 }, "G"),
            createBulletAppearance({ x: 0, y: 4 }, "F"),
            createBulletAppearance({ x: 1, y: 3 }, "R"),
        ],
    ),
    createStation(
        {
            name: "Queens Plaza",
            point: {
                x: 7,
                y: 3,
            },
        },
        [
            createBulletAppearance({ x: 4, y: 0 }, "R"),
            createBulletAppearance({ x: 5, y: 1 }, "F"),
            createBulletAppearance({ x: 6, y: 2 }, "E"),
        ],
    ),
    createStation(
        {
            name: "Some St",
            point: {
                x: 0,
                y: 6,
            },
        },
        [
            createBulletAppearance({ x: 4, y: 5 }, "1"),
            createBulletAppearance({ x: 5, y: 6 }, "7"),
            createBulletAppearance({ x: 3, y: 6 }, "Q"),
        ],
    ),
]);

export default function App(): JSX.Element {
    const [mapDocument, setMapDocument] = useState<MapDocument>(SAMPLE_DOCUMENT);
    const [activeTool, setActiveTool] = useState<Tool>(Tool.INSPECT);
    /** Cell under the pointer, passed to tools for hover previews. */
    const [hoverCell, setHoverCell] = useState<Point | null>(null);
    /** Station the Add Bullet tool adds to: the one whose inspector started it, or a new one. */
    const [bulletTarget, setBulletTarget] = useState<AddBulletTarget | null>(null);
    /** Stations the Move tool starts carrying: the station or group whose inspector started it, if any. */
    const [moveFrom, setMoveFrom] = useState<readonly string[]>([]);
    /** Stations the Rotate tool turns: from the inspector that started it, or picked in the tool. */
    const [rotateGroup, setRotateGroup] = useState<readonly string[]>([]);

    const shift = useKeyModifier("Shift");

    const toolContext = (tool: Tool): ToolContext => ({
        active: activeTool === tool,
        document: mapDocument,
        updateDocument: setMapDocument,
        hoverCell,
        modifiers: { shift },
    });

    // Every tool's hook runs on every render (hooks cannot be conditional);
    // each one does nothing while it is not the active tool.
    const addBulletsTo = (target: AddBulletTarget) => {
        setBulletTarget(target);
        setActiveTool(Tool.ADD_BULLET);
    };
    const tools: Record<Tool, ToolController> = {
        [Tool.INSPECT]: useInspectTool(toolContext(Tool.INSPECT), {
            onAddBullet: (station) => addBulletsTo({ station }),
            onMove: (stations) => {
                setMoveFrom(stations);
                setActiveTool(Tool.MOVE);
            },
            onRotate: (stations) => {
                setRotateGroup(stations);
                setActiveTool(Tool.ROTATE);
            },
            // Adding bullets returns to the inspector of the station they were added to,
            // moving returns to the inspector of the station or group that started it,
            // and rotating returns to the inspector of the group it turned.
            returnTo:
                activeTool === Tool.ADD_BULLET
                    ? stationsSelection(bulletTarget ? [bulletTarget.station] : [])
                    : activeTool === Tool.MOVE
                      ? stationsSelection(moveFrom)
                      : activeTool === Tool.ROTATE
                        ? stationsSelection(rotateGroup)
                        : null,
        }),
        [Tool.ADD_BULLET]: useAddBulletTool(toolContext(Tool.ADD_BULLET), {
            target: bulletTarget,
            onExit: () => setActiveTool(Tool.INSPECT),
        }),
        // A new station's label comes first, then its bullets.
        [Tool.ADD_STATION]: useAddStationTool(toolContext(Tool.ADD_STATION), {
            onLabelPlaced: (label) => addBulletsTo({ station: uuidv4(), label }),
        }),
        [Tool.MOVE]: useMoveTool(toolContext(Tool.MOVE), {
            from: moveFrom,
            onExit: () => setActiveTool(Tool.INSPECT),
        }),
        [Tool.ROTATE]: useRotateTool(toolContext(Tool.ROTATE), {
            group: rotateGroup,
            onGroupChange: setRotateGroup,
            onExit: () => setActiveTool(Tool.INSPECT),
        }),
    };
    const active = tools[activeTool];

    // Escape exits the active tool, back to Inspect. A tool's open pop-up
    // swallows Escape itself, so there Escape only closes the pop-up.
    useEffect(() => {
        if (activeTool === Tool.INSPECT) return;
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === "Escape") setActiveTool(Tool.INSPECT);
        };
        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    }, [activeTool]);

    /** Clicking the active tool's button again deselects it, back to Inspect. */
    const toggleTool = (tool: Tool) => {
        // Started from the sidebar, a tool belongs to no inspector.
        setMoveFrom([]);
        setRotateGroup([]);
        setActiveTool((t) => (t === tool ? Tool.INSPECT : tool));
    };

    return (
        <ThemeProvider theme={theme}>
            <div className="app-shell">
                <Sidebar
                    title={APP_NAME}
                    panel={active.sidebarPanel}>
                    <SidebarSection label="Select">
                        <Stack spacing={1}>
                            <ToggleButton
                                value={Tool.INSPECT}
                                selected={activeTool === Tool.INSPECT}
                                onChange={() => toggleTool(Tool.INSPECT)}
                                size="small"
                                fullWidth
                                color="primary">
                                Inspect
                            </ToggleButton>
                            <ToggleButton
                                value={Tool.MOVE}
                                selected={activeTool === Tool.MOVE}
                                onChange={() => toggleTool(Tool.MOVE)}
                                size="small"
                                fullWidth
                                color="primary">
                                Move
                            </ToggleButton>
                            <ToggleButton
                                value={Tool.ROTATE}
                                selected={activeTool === Tool.ROTATE}
                                onChange={() => toggleTool(Tool.ROTATE)}
                                size="small"
                                fullWidth
                                color="primary">
                                Rotate
                            </ToggleButton>
                        </Stack>
                    </SidebarSection>
                    <SidebarSection label="Stations">
                        <ToggleButton
                            value={Tool.ADD_STATION}
                            selected={activeTool === Tool.ADD_STATION}
                            onChange={() => toggleTool(Tool.ADD_STATION)}
                            size="small"
                            fullWidth
                            color="primary">
                            Add Station
                        </ToggleButton>
                    </SidebarSection>
                </Sidebar>
                <main className={clsx("map-workspace", active.pickElements && "picking")}>
                    <InfiniteGrid
                        onCellHover={setHoverCell}
                        onCellClick={active.onCellClick}
                        onRightClick={() => setActiveTool(Tool.INSPECT)}
                        cursor={active.cursor}>
                        {mapDocument.stations
                            .filter((station) => !active.hiddenStations?.includes(station.id))
                            .map((station) => (
                                <StationView
                                    key={station.id}
                                    station={station}
                                    inspectable
                                />
                            ))}
                        {Object.entries(tools).map(([tool, controller]) => (
                            <Fragment key={tool}>{controller.gridLayer}</Fragment>
                        ))}
                    </InfiniteGrid>
                    {Object.entries(tools).map(([tool, controller]) => (
                        <Fragment key={tool}>{controller.overlay}</Fragment>
                    ))}
                </main>
            </div>
        </ThemeProvider>
    );
}
