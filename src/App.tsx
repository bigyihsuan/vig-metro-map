import { useState, type JSX } from "react";
import "./App.css";
import Grid from "./components/Grid";
import { ViewportProvider } from "./components/ViewportContext";
import RegularBullet from "./components/bullets/RegularBullet";
import ExpressBullet from "./components/bullets/ExpressBullet";
import TrunkTransfer from "./components/transfers/TrunkTransfer";
import ThinTransfer from "./components/transfers/ThinTransfer";
import Station from "./components/station/Station";
import { Box, Drawer, ToggleButton, ToggleButtonGroup, Typography } from "@mui/material";

type EditorState = "none" | "adding-bullet" | "adding-line";

const tools: { id: EditorState; label: string }[] = [
    { id: "none", label: "Select" },
    { id: "adding-bullet", label: "Add station" },
    { id: "adding-line", label: "Add line" },
];

export default function App(): JSX.Element {
    const [editorState, setEditorState] = useState<EditorState>("none");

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
                <Box component="aside" aria-label="App tools" sx={{ p: 2.5 }}>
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
                        <Station name="single bullet">
                            <RegularBullet coordinate={{ x: -1, y: -1 }} letter={"A"} />
                        </Station>
                        <Station name="trunk transfer">
                            <TrunkTransfer>
                                <RegularBullet coordinate={{ x: 0, y: 4 }} letter={"7"} />
                                <ExpressBullet coordinate={{ x: 1, y: 5 }} letter={"7"} />
                            </TrunkTransfer>
                        </Station>
                        <Station name="another trunk transfer">
                            <TrunkTransfer>
                                <RegularBullet coordinate={{ x: 2, y: 0 }} letter={"A"} />
                                <RegularBullet coordinate={{ x: 3, y: 0 }} letter={"C"} />
                                <RegularBullet coordinate={{ x: 4, y: 0 }} letter={"E"} />
                            </TrunkTransfer>
                        </Station>
                        <ThinTransfer>
                            <Station name="m">
                                <RegularBullet coordinate={{ x: 4, y: 3 }} letter={"M"} />
                            </Station>
                            <Station name="fe">
                                <TrunkTransfer>
                                    <RegularBullet coordinate={{ x: 5, y: 5 }} letter={"F"} />
                                    <RegularBullet coordinate={{ x: 5, y: 6 }} letter={"E"} />
                                </TrunkTransfer>
                            </Station>
                            <Station name="g">
                                <RegularBullet coordinate={{ x: 5, y: 8 }} letter={"G"} />
                            </Station>
                        </ThinTransfer>
                    </svg>
                </ViewportProvider>
            </section>
        </main>
    );
}
