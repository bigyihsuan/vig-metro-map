import { useState, type JSX } from "react";
import "./App.css";
import Grid from "./components/Grid";
import { ViewportProvider } from "./components/ViewportContext";
import { Box, Drawer, ToggleButton, ToggleButtonGroup, Typography } from "@mui/material";
import MouseTracker from "./components/util/MouseTracker";
import Bullet from "./components/bullets/Bullet";
import { station, type StationModel } from "./model/station";

type EditorState = "none" | "add-station" | "add-service" | "add-tile";

export default function App(): JSX.Element {
    const [toolSelection, setToolSelection] = useState<EditorState>("none");

    // const [bullets] = useState<BulletModel[]>([
    //     { type: "regular", coordinate: { x: -1, y: -1 }, letter: "A" },
    //     { type: "regular", coordinate: { x: 0, y: 4 }, letter: "7" },
    //     { type: "express", coordinate: { x: 1, y: 5 }, letter: "7" },
    //     { type: "regular", coordinate: { x: 2, y: 0 }, letter: "A" },
    //     { type: "regular", coordinate: { x: 3, y: 0 }, letter: "C" },
    //     { type: "regular", coordinate: { x: 4, y: 0 }, letter: "E" },
    //     { type: "regular", coordinate: { x: 4, y: 3 }, letter: "M" },
    //     { type: "regular", coordinate: { x: 5, y: 5 }, letter: "F" },
    //     { type: "regular", coordinate: { x: 5, y: 6 }, letter: "E" },
    //     { type: "regular", coordinate: { x: 5, y: 8 }, letter: "G" },
    // ]);

    const [stations] = useState<StationModel[]>([
        {
            name: "34 St-Penn Station",
            bullets: [
                { type: "regular", coordinate: { x: 2, y: 0 }, letter: "A" },
                { type: "regular", coordinate: { x: 3, y: 0 }, letter: "C" },
                { type: "regular", coordinate: { x: 4, y: 0 }, letter: "E" },
            ],
        },
        {
            name: "21 St-Queensbridge",
            bullets: [{ type: "regular", coordinate: { x: 4, y: 3 }, letter: "M" }],
        },
        {
            name: "Court Sq-23 St",
            bullets: [
                { type: "regular", coordinate: { x: 5, y: 5 }, letter: "F" },
                { type: "regular", coordinate: { x: 5, y: 6 }, letter: "E" },
            ],
        },
        {
            name: "Court Sq",
            bullets: [{ type: "regular", coordinate: { x: 5, y: 8 }, letter: "G" }],
        },
    ]);

    const ss = stations.map((s) => station(s));

    function handleToolChange(_: React.MouseEvent<HTMLElement>, newTool: EditorState | null) {
        setToolSelection(newTool ? newTool : "none");
    }

    return (
        <main className="app-shell">
            <Drawer
                variant="permanent"
                anchor="left"
                sx={{
                    width: 240,
                    flexShrink: 0,
                    "& .MuiDrawer-paper": {
                        width: 240,
                        boxSizing: "border-box",
                        overflowX: "hidden",
                        overflowY: "auto",
                    },
                }}
            >
                <Box component="aside" aria-label="App tools" sx={{ padding: 2.5 }}>
                    <Typography component="h1" variant="h6" sx={{ marginBottom: 2 }}>
                        Metro Map
                    </Typography>
                    <Typography component="h2" variant="subtitle2" sx={{ marginBottom: 1 }}>
                        Tools
                    </Typography>
                    <Box component="nav" aria-label="Map tools">
                        <ToggleButtonGroup
                            orientation="vertical"
                            fullWidth
                            exclusive
                            onChange={handleToolChange}
                            value={toolSelection}
                            color="primary"
                        >
                            <ToggleButton value={"add-station"}>Add station</ToggleButton>
                            <ToggleButton value={"add-service"}>Add service</ToggleButton>
                            <ToggleButton value={"add-tile"}>Add tile</ToggleButton>
                        </ToggleButtonGroup>
                    </Box>
                </Box>
            </Drawer>

            <ViewportProvider>
                <MouseTracker preview={<Bullet coordinate={{ x: 0, y: 0 }} letter=" " />}>
                    <section className="map-workspace" aria-label="Map workspace">
                        <Grid />
                        <svg
                            aria-hidden="true"
                            style={{
                                position: "absolute",
                                inset: 0,
                                width: "100vw",
                                height: "100vh",
                                zIndex: -1,
                                pointerEvents: "none",
                                overflow: "visible",
                            }}
                        >
                            {ss}
                        </svg>
                    </section>
                </MouseTracker>
            </ViewportProvider>
        </main>
    );
}
