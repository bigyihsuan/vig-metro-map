import Typography from "@mui/material/Typography";
import { useState } from "react";
import type { JSX } from "react/jsx-runtime";
import "./App.css";
import { Color, NYCT } from "./colors";
import BulletView from "./components/Bullet";
import InfiniteGrid from "./components/InfiniteGrid";
import Sidebar, { SidebarSection } from "./components/Sidebar";
import { BulletShape, createBullet } from "./model/bullet";
import { createMapDocument, type MapDocument } from "./model/document";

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
    const [mapDocument] = useState<MapDocument>(SAMPLE_DOCUMENT);

    return (
        <div className="app-shell">
            <Sidebar>
                <SidebarSection label="Map">
                    <Typography variant="body2" color="text.secondary">
                        No tools yet.
                    </Typography>
                </SidebarSection>
            </Sidebar>
            <main className="map-workspace">
                <InfiniteGrid>
                    {mapDocument.bullets.map((bullet) => (
                        <BulletView key={`${bullet.point.x},${bullet.point.y}`} bullet={bullet} />
                    ))}
                </InfiniteGrid>
            </main>
        </div>
    );
}
