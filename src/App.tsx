import ToggleButton from "@mui/material/ToggleButton";
import { useKeyModifier, useToggle } from "@reactuses/core";
import clsx from "clsx";
import { Fragment, useEffect, useState } from "react";
import { v4 as uuidv4 } from "uuid";
import type { JSX } from "react/jsx-runtime";
import "./App.css";
import AppTitle from "./components/AppTitle";
import BigBulletView from "./components/BigBullet";
import FileSection from "./components/FileSection";
import InfiniteGrid from "./components/InfiniteGrid";
import LinesView from "./components/Line";
import Sidebar, { SidebarSection } from "./components/Sidebar";
import ToolHint from "./components/ToolHint";
import StationView from "./components/Station";
import TransfersView from "./components/Transfer";
import { type MapDocument } from "./model/document";
import type { MoveSubject } from "./model/move";
import { cellAt, type Position } from "./model/point";
import { stationsSelection, type Selection } from "./model/selection";
import type { DottedTransfer, ThinTransfer } from "./model/transfer";
import useAddBigBulletTool from "./tools/addBigBullet/useAddBigBulletTool";
import useAddBlobTool from "./tools/addBlob/useAddBlobTool";
import useAddBulletTool, { type AddBulletTarget } from "./tools/addBullet/useAddBulletTool";
import useAddStationTool from "./tools/addStation/useAddStationTool";
import useAddTransferTool from "./tools/addTransfer/useAddTransferTool";
import useDeleteTool from "./tools/delete/useDeleteTool";
import useInspectTool from "./tools/inspect/useInspectTool";
import useMoveTool from "./tools/move/useMoveTool";
import useMoveAnchorTool from "./tools/moveAnchor/useMoveAnchorTool";
import useRotateTool from "./tools/rotate/useRotateTool";
import useServiceTool from "./tools/service/useServiceTool";
import { Tool, type ToolContext, type ToolController } from "./tools/tool";
import { ThemeProvider } from "@mui/material/styles";
import { theme } from "./theme";
import { STR_TOOL_EXIT, STR_TOOL_EXIT_POPUP } from "./constants/strings";
import { SAMPLE_DOCUMENT } from "./sample/sample";
import { FormControlLabel, IconButton, Stack, Switch, ToggleButtonGroup, Tooltip } from "@mui/material";
import BulletIcon from "./components/BulletIcon";
import { createBulletAppearance } from "./model/bullet";
import { U_PX } from "./constants/units";
import { addService, createNewService, isSameBigBullet, serviceAppearance, serviceTooltip } from "./model/service";

/** The tools that show hidden station labels as ghosts, since they work on labels or stations as a whole. */
const SHOW_HIDDEN_LABELS: readonly Tool[] = [Tool.MOVE, Tool.ROTATE, Tool.MOVE_ANCHOR, Tool.DELETE];

/** Kept outside the component so the sidebar does not re-measure it on every render. */
const APP_TITLE = <AppTitle />;

export default function App(): JSX.Element {
    const [mapDocument, setMapDocument] = useState<MapDocument>(SAMPLE_DOCUMENT);
    const [activeTool, setActiveTool] = useState<Tool>(Tool.INSPECT);
    /** Where on the map the pointer is, passed to tools for hover previews. */
    const [hoverPosition, setHoverPosition] = useState<Position | null>(null);
    const hoverCell = hoverPosition && cellAt(hoverPosition);
    /** Station the Add Bullet tool adds to: the one whose inspector started it, or a new one. */
    const [bulletTarget, setBulletTarget] = useState<AddBulletTarget | null>(null);
    /** What the Move tool starts carrying: the station, its label or the group whose inspector started it, if any. */
    const [moveFrom, setMoveFrom] = useState<MoveSubject | null>(null);
    /** Stations the Rotate tool turns: from the inspector that started it, or picked in the tool. */
    const [rotateGroup, setRotateGroup] = useState<readonly string[]>([]);
    /** Station the Move Anchor tool works on: the one whose inspector started it. */
    const [anchorStation, setAnchorStation] = useState<string | null>(null);
    /** Transfer that Add Transfer adds a branch to, or Add Blob a station: the one whose inspector started it, if any. */
    const [branchOf, setBranchOf] = useState<string | null>(null);
    /** Kind of transfer the Add Transfer tool adds. */
    const [transferKind, setTransferKind] = useState<(ThinTransfer | DottedTransfer)["kind"]>("thin");
    /** ID of the service the Service tool edits and draws, and Add Big Bullet adds to: the one clicked in the sidebar. */
    const [serviceId, setServiceId] = useState<string | null>(null);

    const [showGrid, toggleShowGrid] = useToggle(true);

    const shift = useKeyModifier("Shift");

    const toolContext = (tool: Tool): ToolContext => ({
        active: activeTool === tool,
        document: mapDocument,
        updateDocument: setMapDocument,
        hoverCell,
        hoverPosition,
        modifiers: { shift },
    });

    /**
     * What Inspect selects once the active tool is done: the station bullets
     * were added to, whatever started a move, the group that was turned,
     * the station whose anchor was moved, or the transfer that was added to. Other tools return to no selection.
     */
    const inspectorReturn = (): Selection | null => {
        switch (activeTool) {
            case Tool.ADD_BULLET:
                return stationsSelection(bulletTarget ? [bulletTarget.station] : []);
            case Tool.MOVE:
                return moveFrom?.kind === "stations" ? stationsSelection(moveFrom.stations) : moveFrom;
            case Tool.ROTATE:
                return stationsSelection(rotateGroup);
            case Tool.MOVE_ANCHOR:
                return stationsSelection(anchorStation ? [anchorStation] : []);
            case Tool.ADD_TRANSFER:
            case Tool.ADD_BLOB:
                return branchOf === null ? null : { kind: "transfer", id: branchOf };
            default:
                return null;
        }
    };

    /** Opens a service's dialog over the sidebar, to edit it, and draw its lines from there. */
    const openService = (id: string) => {
        setServiceId(id);
        setActiveTool(Tool.SERVICE);
    };

    // Every tool's hook runs on every render (hooks cannot be conditional);
    // each one does nothing while it is not the active tool.
    const addBulletsTo = (target: AddBulletTarget) => {
        setBulletTarget(target);
        setActiveTool(Tool.ADD_BULLET);
    };
    const tools: Record<Tool, ToolController> = {
        [Tool.INSPECT]: useInspectTool(toolContext(Tool.INSPECT), {
            onAddBullet: (station) => addBulletsTo({ station }),
            onMove: (subject) => {
                setMoveFrom(subject);
                setActiveTool(Tool.MOVE);
            },
            onRotate: (stations) => {
                setRotateGroup(stations);
                setActiveTool(Tool.ROTATE);
            },
            onMoveAnchor: (station) => {
                setAnchorStation(station);
                setActiveTool(Tool.MOVE_ANCHOR);
            },
            onOpenService: openService,
            onAddBranch: (transfer) => {
                setBranchOf(transfer);
                // Only thin transfers have branches.
                setTransferKind("thin");
                setActiveTool(Tool.ADD_TRANSFER);
            },
            onAddToBlob: (transfer) => {
                setBranchOf(transfer);
                setActiveTool(Tool.ADD_BLOB);
            },
            returnTo: inspectorReturn(),
        }),
        [Tool.ADD_BULLET]: useAddBulletTool(toolContext(Tool.ADD_BULLET), {
            target: bulletTarget,
            onExit: () => setActiveTool(Tool.INSPECT),
        }),
        // A new station's label comes first, then its bullets.
        [Tool.ADD_STATION]: useAddStationTool(toolContext(Tool.ADD_STATION), {
            onLabelPlaced: (label) => addBulletsTo({ station: uuidv4(), label }),
        }),
        [Tool.ADD_TRANSFER]: useAddTransferTool(toolContext(Tool.ADD_TRANSFER), {
            kind: transferKind,
            branchOf,
            onExit: () => setActiveTool(Tool.INSPECT),
        }),
        [Tool.ADD_BLOB]: useAddBlobTool(toolContext(Tool.ADD_BLOB), {
            blob: branchOf,
            onExit: () => setActiveTool(Tool.INSPECT),
        }),
        [Tool.SERVICE]: useServiceTool(toolContext(Tool.SERVICE), {
            serviceId,
            onAddBigBullet: () => setActiveTool(Tool.ADD_BIG_BULLET),
            onExit: () => setActiveTool(Tool.INSPECT),
        }),
        [Tool.ADD_BIG_BULLET]: useAddBigBulletTool(toolContext(Tool.ADD_BIG_BULLET), {
            serviceId,
            onExit: () => setActiveTool(Tool.SERVICE),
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
        [Tool.MOVE_ANCHOR]: useMoveAnchorTool(toolContext(Tool.MOVE_ANCHOR), {
            station: anchorStation,
            onExit: () => setActiveTool(Tool.INSPECT),
        }),
        [Tool.DELETE]: useDeleteTool(toolContext(Tool.DELETE)),
    };
    const active = tools[activeTool];
    const { exitMode } = active;
    /** Whether nothing is in progress on the map: in Inspect, the default, or a service's dialog while not drawing. */
    const idle = activeTool === Tool.INSPECT || (activeTool === Tool.SERVICE && !exitMode && !active.popupOpen);
    /**
     * The active tool's directions; unless idle, they also say
     * how to leave it or its mode, or how to leave its pop-up while one is open.
     */
    const hint = idle ? active.hint : [...(active.hint ?? []), active.popupOpen ? STR_TOOL_EXIT_POPUP : STR_TOOL_EXIT];

    /** The tool that leaving the active one goes back to: the service's dialog that started it, or else Inspect. */
    const exitTo = activeTool === Tool.ADD_BIG_BULLET ? Tool.SERVICE : Tool.INSPECT;

    // Escape exits the active tool, or only its mode if it is in one. A tool's open pop-up
    // swallows Escape itself, so there Escape only closes the pop-up.
    useEffect(() => {
        if (activeTool === Tool.INSPECT) return;
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key !== "Escape") return;
            if (exitMode) exitMode();
            else setActiveTool(exitTo);
        };
        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    }, [activeTool, exitTo, exitMode]);

    /** Right-clicking exits as Escape does; with nothing in progress, it closes the sidebar's dialog, if one is open. */
    const onRightClick = () => {
        if (exitMode) exitMode();
        else if (!idle) setActiveTool(exitTo);
        else active.sidebarPanel?.onClose();
    };

    /** Shows another document in place of the current one, leaving any tool that was at work on that. */
    const openDocument = (doc: MapDocument) => {
        setMoveFrom(null);
        setRotateGroup([]);
        setBranchOf(null);
        setActiveTool(Tool.INSPECT);
        setMapDocument(doc);
    };

    /** Clicking the active tool's button again deselects it, back to Inspect. */
    const toggleTool = (tool: Tool) => {
        // Started from the sidebar, a tool belongs to no inspector.
        setMoveFrom(null);
        setRotateGroup([]);
        setBranchOf(null);
        setActiveTool((t) => (t === tool ? Tool.INSPECT : tool));
    };

    /** The button of the other kind switches the active tool to it, rather than leaving the tool. */
    const toggleTransferTool = (kind: typeof transferKind) => {
        if (activeTool === Tool.ADD_TRANSFER && kind !== transferKind) setBranchOf(null);
        else toggleTool(Tool.ADD_TRANSFER);
        setTransferKind(kind);
    };

    const addNewService = () => {
        const service = createNewService(mapDocument);
        setMapDocument((doc) => addService(doc, service));
        openService(service.id);
    };

    return (
        <ThemeProvider theme={theme}>
            <div className="app-shell">
                <Sidebar
                    title={APP_TITLE}
                    panel={active.sidebarPanel}
                >
                    <FileSection
                        document={mapDocument}
                        onImport={openDocument}
                    />
                    <SidebarSection label="Manipulators">
                        <Stack spacing={1}>
                            <ToggleButtonGroup
                                exclusive
                                fullWidth
                            >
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
                                <ToggleButton
                                    value={Tool.MOVE}
                                    selected={activeTool === Tool.MOVE}
                                    onChange={() => toggleTool(Tool.MOVE)}
                                    size="small"
                                    fullWidth
                                    color="primary"
                                >
                                    Move
                                </ToggleButton>
                                <ToggleButton
                                    value={Tool.ROTATE}
                                    selected={activeTool === Tool.ROTATE}
                                    onChange={() => toggleTool(Tool.ROTATE)}
                                    size="small"
                                    fullWidth
                                    color="primary"
                                >
                                    Rotate
                                </ToggleButton>
                                <ToggleButton
                                    value={Tool.DELETE}
                                    selected={activeTool === Tool.DELETE}
                                    onChange={() => toggleTool(Tool.DELETE)}
                                    size="small"
                                    fullWidth
                                    color="primary"
                                >
                                    Delete
                                </ToggleButton>
                            </ToggleButtonGroup>
                            <FormControlLabel
                                control={
                                    <Switch
                                        checked={showGrid}
                                        onChange={toggleShowGrid}
                                        slotProps={{ input: { "aria-label": "controlled" } }}
                                    />
                                }
                                label="Show grid"
                            />
                        </Stack>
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
                    <SidebarSection label="Transfers">
                        <ToggleButtonGroup
                            exclusive
                            fullWidth
                            aria-label="Add transfer"
                        >
                            <ToggleButton
                                value="thin"
                                selected={activeTool === Tool.ADD_TRANSFER && transferKind === "thin"}
                                onChange={() => toggleTransferTool("thin")}
                                size="small"
                                color="primary"
                            >
                                Add Thin
                            </ToggleButton>
                            <ToggleButton
                                value="dotted"
                                selected={activeTool === Tool.ADD_TRANSFER && transferKind === "dotted"}
                                onChange={() => toggleTransferTool("dotted")}
                                size="small"
                                color="primary"
                            >
                                Add Dotted
                            </ToggleButton>
                            <ToggleButton
                                value="blob"
                                selected={activeTool === Tool.ADD_BLOB}
                                onChange={() => toggleTool(Tool.ADD_BLOB)}
                                size="small"
                                color="primary"
                            >
                                Add Blob
                            </ToggleButton>
                        </ToggleButtonGroup>
                    </SidebarSection>
                    <SidebarSection label="Services">
                        {mapDocument.services
                            // String.localeCompare might be too slow to run on every re-render: https://stackoverflow.com/q/14677060/8143168
                            .toSorted((a, b) => a.symbol.localeCompare(b.symbol))
                            .map((s) => (
                                <Tooltip
                                    key={s.id}
                                    title={serviceTooltip(s)}
                                >
                                    <IconButton onClick={() => openService(s.id)}>
                                        <BulletIcon
                                            bullet={serviceAppearance(s)}
                                            size={U_PX / 2}
                                        />
                                    </IconButton>
                                </Tooltip>
                            ))}
                        <Tooltip title="Add service">
                            <IconButton onClick={addNewService}>
                                <BulletIcon
                                    bullet={createBulletAppearance({ x: 0, y: 0 }, "+")}
                                    size={U_PX / 2}
                                />
                            </IconButton>
                        </Tooltip>
                    </SidebarSection>
                </Sidebar>
                <main className={clsx("map-workspace", active.pickElements && "picking")}>
                    <InfiniteGrid
                        onHover={setHoverPosition}
                        onCellClick={active.onCellClick}
                        onRightClick={onRightClick}
                        cursor={active.cursor}
                        showGrid={showGrid}
                    >
                        {/* Only Inspect and Delete work on lines; for other tools, clicks go through them to the map. */}
                        <LinesView
                            document={active.preview ?? mapDocument}
                            inspectable={activeTool === Tool.INSPECT || activeTool === Tool.DELETE}
                        />
                        {mapDocument.services.flatMap((service) =>
                            service.bigBullets
                                .map((point) => ({ service: service.id, point }))
                                .filter(
                                    (ref) => !active.hiddenBigBullet || !isSameBigBullet(ref, active.hiddenBigBullet),
                                )
                                .map(({ point }) => (
                                    <BigBulletView
                                        key={`${service.id} ${point.x},${point.y}`}
                                        service={service}
                                        point={point}
                                    />
                                )),
                        )}
                        <TransfersView
                            document={active.preview ?? mapDocument}
                            inspectable={activeTool === Tool.INSPECT || activeTool === Tool.DELETE}
                        />
                        {mapDocument.stations
                            .filter((station) => !active.hiddenStations?.includes(station.id))
                            .map((station) => (
                                <StationView
                                    key={station.id}
                                    station={station}
                                    inspectable
                                    showHiddenLabel={SHOW_HIDDEN_LABELS.includes(activeTool)}
                                />
                            ))}
                        {Object.entries(tools).map(([tool, controller]) => (
                            <Fragment key={tool}>{controller.gridLayer}</Fragment>
                        ))}
                    </InfiniteGrid>
                    {Object.entries(tools).map(([tool, controller]) => (
                        <Fragment key={tool}>{controller.overlay}</Fragment>
                    ))}
                    <ToolHint lines={hint} />
                </main>
            </div>
        </ThemeProvider>
    );
}
