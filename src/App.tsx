import ToggleButton from "@mui/material/ToggleButton";
import clsx from "clsx";
import { Fragment, useEffect, useState } from "react";
import type { JSX } from "react/jsx-runtime";
import "./App.css";
import { Color } from "./colors";
import BulletView from "./components/Bullet";
import InfiniteGrid from "./components/InfiniteGrid";
import Sidebar, { SidebarSection } from "./components/Sidebar";
import StationView from "./components/Station";
import { createBullet } from "./model/bullet";
import { createMapDocument, type MapDocument } from "./model/document";
import type { Point } from "./model/point";
import useAddBulletTool from "./tools/addBullet/useAddBulletTool";
import useAddStationTool from "./tools/addStation/useAddStationTool";
import useInspectTool from "./tools/inspect/useInspectTool";
import { Tool, type ToolContext, type ToolController } from "./tools/tool";
import { ThemeProvider } from "@mui/material/styles";
import { theme } from "./theme";
import { APP_NAME } from "./strings";

/** Placeholder content until documents can be loaded or edited. */
const SAMPLE_DOCUMENT: MapDocument = createMapDocument(
    [],
    [
        {
            label: {
                name: "34 St\nPenn\nStation",
                point: {
                    x: -2,
                    y: 0,
                },
            },
            bullets: [
                createBullet({ x: 0, y: 0 }, "A", { color: Color.BLACK }),
                createBullet({ x: 1, y: 0 }, "C", { color: Color.BLACK }),
                createBullet({ x: 2, y: 0 }, "E", { color: Color.BLACK }),
            ],
        },
        {
            label: {
                name: "4 Av-9 St",
                point: {
                    x: -3,
                    y: 3,
                },
            },
            bullets: [
                createBullet({ x: 0, y: 3 }, "G"),
                createBullet({ x: 0, y: 4 }, "F"),
                createBullet({ x: 1, y: 3 }, "R"),
            ],
        },
        {
            label: {
                name: "Queens Plaza",
                point: {
                    x: 7,
                    y: 3,
                },
            },
            bullets: [
                createBullet({ x: 4, y: 0 }, "R"),
                createBullet({ x: 5, y: 1 }, "F"),
                createBullet({ x: 6, y: 2 }, "E"),
            ],
        },
        {
            label: {
                name: "Some St",
                point: {
                    x: 0,
                    y: 6,
                },
            },
            bullets: [
                createBullet({ x: 4, y: 5 }, "1"),
                createBullet({ x: 5, y: 6 }, "7"),
                createBullet({ x: 3, y: 6 }, "Q"),
            ],
        },
    ],
);

export default function App(): JSX.Element {
    const [mapDocument, setMapDocument] = useState<MapDocument>(SAMPLE_DOCUMENT);
    const [activeTool, setActiveTool] = useState<Tool>(Tool.INSPECT);
    /** Cell under the pointer, passed to tools for hover previews. */
    const [hoverCell, setHoverCell] = useState<Point | null>(null);

    const toolContext = (tool: Tool): ToolContext => ({
        active: activeTool === tool,
        document: mapDocument,
        updateDocument: setMapDocument,
        hoverCell,
    });

    // Every tool's hook runs on every render (hooks cannot be conditional);
    // each one does nothing while it is not the active tool.
    const tools: Record<Tool, ToolController> = {
        [Tool.INSPECT]: useInspectTool(toolContext(Tool.INSPECT)),
        [Tool.ADD_BULLET]: useAddBulletTool(toolContext(Tool.ADD_BULLET)),
        [Tool.ADD_STATION]: useAddStationTool(toolContext(Tool.ADD_STATION)),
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
    const toggleTool = (tool: Tool) => setActiveTool((t) => (t === tool ? Tool.INSPECT : tool));

    return (
        <ThemeProvider theme={theme}>
            <div className="app-shell">
                <Sidebar title={APP_NAME} panel={active.sidebarPanel}>
                    <SidebarSection label="Select">
                        <ToggleButton
                            value={Tool.INSPECT}
                            selected={activeTool === Tool.INSPECT}
                            onChange={() => toggleTool(Tool.INSPECT)}
                            size="small"
                            fullWidth
                            color="primary"
                        >
                            Inspect
                        </ToggleButton>
                    </SidebarSection>
                    <SidebarSection label="Bullets">
                        <ToggleButton
                            value={Tool.ADD_BULLET}
                            selected={activeTool === Tool.ADD_BULLET}
                            onChange={() => toggleTool(Tool.ADD_BULLET)}
                            size="small"
                            fullWidth
                            color="primary"
                        >
                            Add Bullet
                        </ToggleButton>
                    </SidebarSection>
                    <SidebarSection label="Stations">
                        <ToggleButton
                            value={Tool.ADD_STATION}
                            selected={activeTool === Tool.ADD_STATION}
                            onChange={() => toggleTool(Tool.ADD_STATION)}
                            size="small"
                            fullWidth
                            color="primary"
                        >
                            Add Station
                        </ToggleButton>
                    </SidebarSection>
                </Sidebar>
                <main className={clsx("map-workspace", activeTool === Tool.INSPECT && "inspecting")}>
                    <InfiniteGrid
                        onCellHover={setHoverCell}
                        onCellClick={active.onCellClick}
                        onRightClick={() => setActiveTool(Tool.INSPECT)}
                        cursor={active.cursor}
                    >
                        {mapDocument.bullets.map((bullet, index) => (
                            <BulletView
                                key={`${bullet.point.x},${bullet.point.y}`}
                                bullet={bullet}
                                elementRef={{ kind: "bullet", index }}
                            />
                        ))}
                        {mapDocument.stations.map((station, index) => {
                            const { x, y } = station.bullets[0].point;
                            return <StationView key={`${x},${y}`} station={station} index={index} />;
                        })}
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
