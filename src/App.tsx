import ToggleButton from "@mui/material/ToggleButton";
import { Fragment, useEffect, useState } from "react";
import type { JSX } from "react/jsx-runtime";
import "./App.css";
import { Color, NYCT } from "./colors";
import BulletView from "./components/Bullet";
import InfiniteGrid from "./components/InfiniteGrid";
import Sidebar, { SidebarSection } from "./components/Sidebar";
import StationView from "./components/Station";
import { BulletShape, createBullet } from "./model/bullet";
import { createMapDocument, type MapDocument } from "./model/document";
import type { Point } from "./model/point";
import useAddBulletTool from "./tools/addBullet/useAddBulletTool";
import useAddStationTool from "./tools/addStation/useAddStationTool";
import { Tool, type ToolContext, type ToolController } from "./tools/tool";

/** Placeholder content until documents can be loaded or edited. */
const SAMPLE_DOCUMENT: MapDocument = createMapDocument(
    [
        createBullet({ x: 0, y: 0 }, "A", { color: NYCT.BLUE }),
        createBullet({ x: 1, y: 0 }, "F", { color: NYCT.ORANGE }),
        createBullet({ x: 2, y: 0 }, "G", { color: NYCT.LIME }),
        createBullet({ x: 3, y: 0 }, "J", { color: NYCT.BROWN }),
        createBullet({ x: 4, y: 0 }, "N", { color: NYCT.YELLOW }),
        createBullet({ x: 0, y: 1 }, "1", { color: NYCT.RED }),
        createBullet({ x: 1, y: 1 }, "4", { color: NYCT.GREEN }),
        createBullet({ x: 2, y: 1 }, "7", { color: NYCT.PURPLE }),
        createBullet({ x: 3, y: 1 }, "6", { color: NYCT.GREEN, shape: BulletShape.DIAMOND }),
        createBullet({ x: 4, y: 1 }, "S", { color: NYCT.GRAY }),
        createBullet({ x: 5, y: 1 }, "a", { color: NYCT.GREEN, shape: BulletShape.DIAMOND }),
        createBullet({ x: 0, y: 2 }, "", { color: NYCT.LIGHT_BLUE }),
        createBullet({ x: 1, y: 2 }, "W", { color: Color.WHITE }),
        createBullet({ x: 2, y: 2 }, "B"),
    ],
    [
        {
            label: {
                name: "34 St\nPenn\nStation",
                point: {
                    x: 6,
                    y: 6,
                },
            },
            bullets: [
                createBullet({ x: 8, y: 6 }, "A", { color: Color.BLACK }),
                createBullet({ x: 9, y: 6 }, "C", { color: Color.BLACK }),
                createBullet({ x: 10, y: 6 }, "E", { color: Color.BLACK }),
            ],
        },
    ],
);

export default function App(): JSX.Element {
    const [mapDocument, setMapDocument] = useState<MapDocument>(SAMPLE_DOCUMENT);
    const [activeTool, setActiveTool] = useState<Tool | null>(null);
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
        [Tool.ADD_BULLET]: useAddBulletTool(toolContext(Tool.ADD_BULLET)),
        [Tool.ADD_STATION]: useAddStationTool(toolContext(Tool.ADD_STATION)),
    };
    const active = activeTool ? tools[activeTool] : null;

    // Escape exits the active tool. A tool's open pop-up swallows Escape itself,
    // so there Escape only closes the pop-up.
    useEffect(() => {
        if (!activeTool) return;
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === "Escape") setActiveTool(null);
        };
        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    }, [activeTool]);

    /** Clicking the active tool's button again deselects it. */
    const toggleTool = (tool: Tool) => setActiveTool((t) => (t === tool ? null : tool));

    return (
        <div className="app-shell">
            <Sidebar>
                <SidebarSection label="Bullets">
                    <ToggleButton
                        value={Tool.ADD_BULLET}
                        selected={activeTool === Tool.ADD_BULLET}
                        onChange={() => toggleTool(Tool.ADD_BULLET)}
                        size="small"
                        fullWidth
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
                    >
                        Add Station
                    </ToggleButton>
                </SidebarSection>
            </Sidebar>
            <main className="map-workspace">
                <InfiniteGrid
                    onCellHover={setHoverCell}
                    onCellClick={active?.onCellClick}
                    onRightClick={() => setActiveTool(null)}
                    cursor={active?.cursor}
                >
                    {mapDocument.bullets.map((bullet) => (
                        <BulletView key={`${bullet.point.x},${bullet.point.y}`} bullet={bullet} />
                    ))}
                    {mapDocument.stations.map((station) => {
                        const { x, y } = station.bullets[0].point;
                        return <StationView key={`${x},${y}`} station={station} />;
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
    );
}
