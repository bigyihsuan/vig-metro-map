import { useState, type JSX } from "react";
import "./App.css";
import Grid from "./components/Grid";
import { ViewportProvider } from "./components/ViewportContext";
import { Box, Drawer, ToggleButton, ToggleButtonGroup, Typography } from "@mui/material";
import { bullet, type BulletModel } from "./model/model";

type EditorState = "none" | "adding-bullet" | "adding-line";

const tools: { id: EditorState; label: string }[] = [
    { id: "none", label: "Select" },
    { id: "adding-bullet", label: "Add station" },
    { id: "adding-line", label: "Add line" },
];

export default function App(): JSX.Element {
    const [editorState, setEditorState] = useState<EditorState>("none");

    const [bullets] = useState<BulletModel[]>([
        { type: "regular", coordinate: { x: -1, y: -1 }, letter: "A" },
        { type: "regular", coordinate: { x: 0, y: 4 }, letter: "7" },
        { type: "express", coordinate: { x: 1, y: 5 }, letter: "7" },
        { type: "regular", coordinate: { x: 2, y: 0 }, letter: "A" },
        { type: "regular", coordinate: { x: 3, y: 0 }, letter: "C" },
        { type: "regular", coordinate: { x: 4, y: 0 }, letter: "E" },
        { type: "regular", coordinate: { x: 4, y: 3 }, letter: "M" },
        { type: "regular", coordinate: { x: 5, y: 5 }, letter: "F" },
        { type: "regular", coordinate: { x: 5, y: 6 }, letter: "E" },
        { type: "regular", coordinate: { x: 5, y: 8 }, letter: "G" },
    ]);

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
                            value={editorState}
                            onChange={(_, nextEditorState: EditorState | null) => {
                                if (nextEditorState !== null) {
                                    setEditorState(nextEditorState);
                                }
                            }}
                        >
                            {tools.map((tool) => (
                                <ToggleButton key={tool.id} value={tool.id}>
                                    {tool.label}
                                </ToggleButton>
                            ))}
                        </ToggleButtonGroup>
                    </Box>
                </Box>
            </Drawer>

            <section className="map-workspace" aria-label="Map workspace">
                <ViewportProvider>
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
                        {bullets.map((b) => bullet(b))}
                    </svg>
                </ViewportProvider>
            </section>
        </main>
    );
}
