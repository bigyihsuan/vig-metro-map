import ToggleButton from "@mui/material/ToggleButton";
import { useState } from "react";
import type { JSX } from "react/jsx-runtime";
import "./App.css";
import { Color, NYCT } from "./colors";
import BulletView from "./components/Bullet";
import BulletEditor from "./components/BulletEditor";
import InfiniteGrid from "./components/InfiniteGrid";
import Sidebar, { SidebarSection } from "./components/Sidebar";
import { BulletShape, createBullet, type Bullet } from "./model/bullet";
import { createMapDocument, type MapDocument } from "./model/document";
import type { Point } from "./model/point";
import { Tool } from "./tools";

/** Placeholder content until documents can be loaded or edited. */
const SAMPLE_DOCUMENT: MapDocument = createMapDocument([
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
    createBullet({ x: 5, y: 1 }, "W", { color: NYCT.GREEN, shape: BulletShape.DIAMOND }),
    createBullet({ x: 0, y: 2 }, "", { color: NYCT.LIGHT_BLUE }),
    createBullet({ x: 1, y: 2 }, "W", { color: Color.WHITE }),
    createBullet({ x: 2, y: 2 }, "B"),
]);

export default function App(): JSX.Element {
    const [mapDocument, setMapDocument] = useState<MapDocument>(SAMPLE_DOCUMENT);
    const [activeTool, setActiveTool] = useState<Tool | null>(null);
    /** Cell under the pointer, for the placement ghost. */
    const [hoverCell, setHoverCell] = useState<Point | null>(null);
    /** Bullet placed but not yet added to the document, while its editor is open. */
    const [pendingBullet, setPendingBullet] = useState<Bullet | null>(null);
    const [editorAnchor, setEditorAnchor] = useState<{ x: number; y: number } | null>(null);

    const isOccupied = (p: Point) =>
        mapDocument.bullets.some((b) => b.point.x === p.x && b.point.y === p.y);

    /** Clicking the active tool's button again deselects it. */
    const toggleTool = (tool: Tool) => setActiveTool((t) => (t === tool ? null : tool));

    const onCellClick = (point: Point, client: { x: number; y: number }) => {
        if (activeTool !== Tool.ADD_BULLET || pendingBullet || isOccupied(point)) return;
        setPendingBullet(createBullet(point, ""));
        setEditorAnchor(client);
    };

    const commitPendingBullet = () => {
        const bullet = pendingBullet;
        if (bullet) {
            setMapDocument((doc) => ({ ...doc, bullets: [...doc.bullets, bullet] }));
        }
        setPendingBullet(null);
        setEditorAnchor(null);
    };

    const cancelPendingBullet = () => {
        setPendingBullet(null);
        setEditorAnchor(null);
    };

    const ghost =
        activeTool === Tool.ADD_BULLET && !pendingBullet && hoverCell && !isOccupied(hoverCell)
            ? createBullet(hoverCell, "")
            : null;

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
            </Sidebar>
            <main className="map-workspace">
                <InfiniteGrid
                    onCellHover={setHoverCell}
                    onCellClick={onCellClick}
                    onRightClick={() => setActiveTool(null)}
                    cursor={ghost ? "crosshair" : undefined}
                >
                    {mapDocument.bullets.map((bullet) => (
                        <BulletView key={`${bullet.point.x},${bullet.point.y}`} bullet={bullet} />
                    ))}
                    {pendingBullet && <BulletView bullet={pendingBullet} />}
                    {ghost && <BulletView bullet={ghost} ghost />}
                </InfiniteGrid>
                <BulletEditor
                    bullet={pendingBullet}
                    anchor={editorAnchor}
                    onChange={setPendingBullet}
                    onAdd={commitPendingBullet}
                    onCancel={cancelPendingBullet}
                />
            </main>
        </div>
    );
}
