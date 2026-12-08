import { useEffect, useRef, useState, type ChangeEvent, type JSX, type MouseEvent } from "react";
import { v4 as uuid } from "uuid";
import { Alert, Box, Button, Drawer, ToggleButton, ToggleButtonGroup, Typography } from "@mui/material";
import "./App.css";
import Grid from "./components/Grid";
import MapDocumentView from "./components/MapDocumentView";
import { ViewportProvider, useViewport } from "./components/ViewportContext";
import MouseTracker from "./components/util/MouseTracker";
import Bullet from "./components/bullets/Bullet";
import { CELL_SIZE_PX } from "./constants";
import {
    addServiceAt,
    addStationAt,
    deserializeMapDocument,
    initialMapDocument,
    removeAt,
    serializeMapDocument,
    type MapDocument,
} from "./model/mapDocument";
import { mapDocumentToSvg } from "./model/mapSvg";

type EditorTool = "none" | "add-station" | "add-service" | "add-tile" | "remove";
const STORAGE_KEY = "vig-metro-map.document.v1";

function readInitialDocument(): { document: MapDocument; error: string | null } {
    try {
        const saved = localStorage.getItem(STORAGE_KEY);
        return { document: saved ? deserializeMapDocument(saved) : initialMapDocument, error: null };
    } catch (error) {
        return {
            document: initialMapDocument,
            error: `Could not load the saved map: ${error instanceof Error ? error.message : String(error)}`,
        };
    }
}

function downloadFile(filename: string, contents: BlobPart, type: string): void {
    const url = URL.createObjectURL(new Blob([contents], { type }));
    const anchor = window.document.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function downloadPng(mapDocument: MapDocument): Promise<void> {
    const svgUrl = URL.createObjectURL(
        new Blob([mapDocumentToSvg(mapDocument)], { type: "image/svg+xml;charset=utf-8" }),
    );
    try {
        const image = new Image();
        image.src = svgUrl;
        await image.decode();
        const canvas = window.document.createElement("canvas");
        canvas.width = image.naturalWidth;
        canvas.height = image.naturalHeight;
        const context = canvas.getContext("2d");
        if (!context) throw new Error("This browser could not create an image canvas.");
        context.drawImage(image, 0, 0);
        const png = await new Promise<Blob>((resolve, reject) => {
            canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("PNG encoding failed."))), "image/png");
        });
        downloadFile("metro-map.png", png, "image/png");
    } finally {
        URL.revokeObjectURL(svgUrl);
    }
}

function printPdf(mapDocument: MapDocument): void {
    const popup = window.open("", "_blank");
    if (!popup) throw new Error("The print window was blocked. Allow pop-ups to print or save as PDF.");
    popup.document.open();
    popup.document.write(
        `<!doctype html><html><head><title>${mapDocument.metadata.name}</title><style>@page{margin:0}body{margin:0}svg{display:block;width:100vw;height:100vh;object-fit:contain}</style></head><body>${mapDocumentToSvg(mapDocument)}</body></html>`,
    );
    popup.document.close();
    window.setTimeout(() => {
        if (!popup.closed) popup.print();
    }, 500);
}

function MapEditor(): JSX.Element {
    const [initialState] = useState(readInitialDocument);
    const [mapDocument, setMapDocument] = useState(initialState.document);
    const [toolSelection, setToolSelection] = useState<EditorTool>("none");
    const [errorMessage, setErrorMessage] = useState(initialState.error);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const viewport = useViewport();
    const hasMounted = useRef(false);

    useEffect(() => {
        if (!hasMounted.current) {
            hasMounted.current = true;
            if (initialState.error) return;
        }
        try {
            localStorage.setItem(STORAGE_KEY, serializeMapDocument(mapDocument));
        } catch (error) {
            const message = `Could not save the map locally: ${error instanceof Error ? error.message : String(error)}`;
            window.setTimeout(() => setErrorMessage(message), 0);
        }
    }, [mapDocument, initialState.error]);

    function handleToolChange(_: MouseEvent<HTMLElement>, newTool: EditorTool | null) {
        setToolSelection(newTool ?? "none");
    }

    function handleMapClick(event: MouseEvent<HTMLElement>) {
        if (toolSelection === "none") return;
        const coordinate = {
            x: Math.round((event.clientX - window.innerWidth / 2 - viewport.offsetX) / (CELL_SIZE_PX * viewport.scale)),
            y: Math.round(
                (event.clientY - window.innerHeight / 2 - viewport.offsetY) / (CELL_SIZE_PX * viewport.scale),
            ),
        };

        switch (toolSelection) {
            case "add-station": {
                const name = window.prompt("Station name", "New station");
                if (name === null) return;
                const letter = window.prompt("Service letter", "A");
                if (letter === null) return;
                if (!letter.trim()) {
                    setErrorMessage("Service letter cannot be empty.");
                    return;
                }
                setMapDocument((document) => addStationAt(document, coordinate, name, letter, uuid));
                break;
            }
            case "add-service": {
                const letter = window.prompt("Service letter", "A");
                if (letter === null) return;
                if (!letter.trim()) {
                    setErrorMessage("Service letter cannot be empty.");
                    return;
                }
                setMapDocument((document) => addServiceAt(document, coordinate, letter, uuid));
                break;
            }
            case "add-tile":
                setMapDocument((document) => ({
                    ...document,
                    tiles: [
                        ...document.tiles.filter(
                            (tile) => tile.coordinate.x !== coordinate.x || tile.coordinate.y !== coordinate.y,
                        ),
                        { coordinate, kind: "water" },
                    ],
                }));
                break;
            case "remove":
                setMapDocument((document) => removeAt(document, coordinate));
                break;
        }
    }

    async function handleImport(event: ChangeEvent<HTMLInputElement>) {
        const file = event.target.files?.[0];
        if (!file) return;
        try {
            setMapDocument(deserializeMapDocument(await file.text()));
            setErrorMessage(null);
        } catch (error) {
            setErrorMessage(`Could not open map file: ${error instanceof Error ? error.message : String(error)}`);
        } finally {
            event.target.value = "";
        }
    }

    function handleAction(action: () => void) {
        try {
            action();
            setErrorMessage(null);
        } catch (error) {
            setErrorMessage(error instanceof Error ? error.message : String(error));
        }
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
                        Edit
                    </Typography>
                    <Box component="nav" aria-label="Map tools" sx={{ marginBottom: 2 }}>
                        <ToggleButtonGroup
                            orientation="vertical"
                            fullWidth
                            exclusive
                            onChange={handleToolChange}
                            value={toolSelection}
                            color="primary"
                        >
                            <ToggleButton value="add-station">Add station</ToggleButton>
                            <ToggleButton value="add-service">Add service</ToggleButton>
                            <ToggleButton value="add-tile">Add water tile</ToggleButton>
                            <ToggleButton value="remove">Remove at cell</ToggleButton>
                        </ToggleButtonGroup>
                    </Box>
                    <Typography component="h2" variant="subtitle2" sx={{ marginBottom: 1 }}>
                        Map file
                    </Typography>
                    <Box sx={{ display: "grid", gap: 1 }}>
                        <Button
                            variant="outlined"
                            onClick={() =>
                                handleAction(() =>
                                    downloadFile(
                                        "metro-map.json",
                                        serializeMapDocument(mapDocument),
                                        "application/json",
                                    ),
                                )
                            }
                        >
                            Download JSON
                        </Button>
                        <Button variant="outlined" onClick={() => fileInputRef.current?.click()}>
                            Open JSON
                        </Button>
                        <input
                            ref={fileInputRef}
                            type="file"
                            accept=".json,application/json"
                            hidden
                            onChange={(event) => void handleImport(event)}
                        />
                        <Button
                            variant="outlined"
                            onClick={() =>
                                handleAction(() =>
                                    downloadFile("metro-map.svg", mapDocumentToSvg(mapDocument), "image/svg+xml"),
                                )
                            }
                        >
                            Export SVG
                        </Button>
                        <Button
                            variant="outlined"
                            onClick={() =>
                                void downloadPng(mapDocument)
                                    .then(() => setErrorMessage(null))
                                    .catch((error: unknown) =>
                                        setErrorMessage(
                                            `Could not export PNG: ${error instanceof Error ? error.message : String(error)}`,
                                        ),
                                    )
                            }
                        >
                            Export PNG
                        </Button>
                        <Button variant="outlined" onClick={() => handleAction(() => printPdf(mapDocument))}>
                            Print / Save PDF
                        </Button>
                    </Box>
                    {errorMessage ? (
                        <Alert severity="error" sx={{ marginTop: 2 }} onClose={() => setErrorMessage(null)}>
                            {errorMessage}
                        </Alert>
                    ) : null}
                </Box>
            </Drawer>

            <MouseTracker preview={<Bullet coordinate={{ x: 0, y: 0 }} letter=" " />}>
                <section
                    className="map-workspace"
                    aria-label="Map workspace"
                    data-map-surface="true"
                    onClick={handleMapClick}
                    onPointerDown={(event) => {
                        if (toolSelection !== "none") event.stopPropagation();
                    }}
                >
                    <Grid />
                    <MapDocumentView document={mapDocument} />
                </section>
            </MouseTracker>
        </main>
    );
}

export default function App(): JSX.Element {
    return (
        <ViewportProvider>
            <MapEditor />
        </ViewportProvider>
    );
}
