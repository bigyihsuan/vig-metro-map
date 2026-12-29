import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import List from "@mui/material/List";
import ListItemButton from "@mui/material/ListItemButton";
import ListItemIcon from "@mui/material/ListItemIcon";
import ListItemText from "@mui/material/ListItemText";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { useState, type ReactNode } from "react";
import type { JSX } from "react/jsx-runtime";
import BulletFields from "../../components/BulletFields";
import BulletIcon from "../../components/BulletIcon";
import ColorField from "../../components/ColorField";
import DeleteStationDialog from "../../components/DeleteStationDialog";
import Fields from "../../components/Fields";
import LabelAlignField from "../../components/LabelAlignField";
import LineStyleField from "../../components/LineStyleField";
import { singleLine } from "../../constants/strings";
import type { Bullet } from "../../model/bullet";
import { deleteStation, type MapDocument } from "../../model/document";
import {
    alignStationLabel,
    getBullet,
    getBulletStation,
    getLine,
    getStation,
    getTransfer,
    renameStation,
    replaceBullet,
    setLabelsHidden,
    type ElementRef,
} from "../../model/elementRef";
import { moveLineLayer, recolorLine, setLineStyle } from "../../model/line";
import type { MoveSubject } from "../../model/move";
import type { Selection } from "../../model/selection";
import { getService, serviceAppearance, serviceTooltip, type Service } from "../../model/service";
import { isValidStationName, type LabelAlign, type Station } from "../../model/station";
import {
    deleteTransfer,
    setTransferBend,
    setTransferTrunk,
    stationTransfers,
    transferStations,
    type DottedTransfer,
    type ThinTransfer,
    type Transfer,
} from "../../model/transfer";
import type { ToolContext } from "../tool";
import BendField from "./BendField";
import LabelVisibilityButton from "./LabelVisibilityButton";
import LayerField from "./LayerField";
import TrunkField from "./TrunkField";

/** Size of the bullet icons in link rows. */
const LINK_ICON_PX = 24;

type InspectorProps = {
    document: MapDocument;
    selected: Selection;
    updateDocument: ToolContext["updateDocument"];
    /** Inspects another element instead, from a link in this one. */
    onSelect: (ref: ElementRef) => void;
    /** Called when the user confirms with Enter. */
    onDone: () => void;
    /** Starts the Add Bullet tool for the station with this ID. */
    onAddBullet: (station: string) => void;
    /** Starts the Move tool carrying this. */
    onMove: (subject: MoveSubject) => void;
    /** Starts the Rotate tool for the stations with these IDs. */
    onRotate: (stations: readonly string[]) => void;
    /** Starts the Move Anchor tool for the station with this ID. */
    onMoveAnchor: (station: string) => void;
    /** Opens the dialog of the service with this ID. */
    onOpenService: (service: string) => void;
    /** Starts adding a branch to the transfer with this ID. */
    onAddBranch: (transfer: string) => void;
    /** Starts adding a station to the blob transfer with this ID. */
    onAddToBlob: (transfer: string) => void;
};

/**
 * The selected element's editable properties, all but its position, and links
 * to the elements it is joined to; or, for a group, links to its stations.
 * Changes apply to the document as they are made.
 */
export default function Inspector({
    document,
    selected,
    updateDocument,
    onSelect,
    onDone,
    onAddBullet,
    onMove,
    onRotate,
    onMoveAnchor,
    onOpenService,
    onAddBranch,
    onAddToBlob,
}: InspectorProps): JSX.Element | null {
    if (selected.kind === "stations") {
        const stations = document.stations.filter((s) => selected.stations.includes(s.id));
        return (
            <Fields onDone={onDone}>
                <LinkSection label={`${stations.length} stations`}>
                    {stations.map((station) => (
                        <StationLink
                            key={station.id}
                            station={station}
                            onSelect={onSelect}
                        />
                    ))}
                </LinkSection>
                <ActionButton
                    action="move-group"
                    onClick={() => onMove({ kind: "stations", stations: selected.stations })}
                >
                    Move Group
                </ActionButton>
                <ActionButton
                    action="rotate-group"
                    onClick={() => onRotate(selected.stations)}
                >
                    Rotate Group
                </ActionButton>
            </Fields>
        );
    }

    if (selected.kind === "stationLabel") {
        const station = getStation(document, selected);
        if (!station) return null;
        return (
            <StationInspector
                document={document}
                station={station}
                onRename={(name) => updateDocument((doc) => renameStation(doc, station.id, name))}
                onHideLabel={(hidden) => updateDocument((doc) => setLabelsHidden(doc, [station.id], hidden))}
                onAlign={(align) => updateDocument((doc) => alignStationLabel(doc, station.id, align))}
                onSelect={onSelect}
                onDone={onDone}
                onAddBullet={() => onAddBullet(station.id)}
                onMove={() => onMove({ kind: "stations", stations: [station.id] })}
                onMoveLabel={() => onMove({ kind: "stationLabel", station: station.id })}
                onRotate={() => onRotate([station.id])}
                onMoveAnchor={() => onMoveAnchor(station.id)}
                onDelete={() => updateDocument((doc) => deleteStation(doc, station.id))}
            />
        );
    }

    if (selected.kind === "line") {
        const line = getLine(document, selected);
        if (!line) return null;
        const service = line.service === null ? undefined : getService(document, line.service);
        return (
            <Fields onDone={onDone}>
                <ColorField
                    color={line.color}
                    onChange={(color) => updateDocument((doc) => recolorLine(doc, line.id, color))}
                />
                <LineStyleField
                    lineStyle={line.lineStyle}
                    onChange={(lineStyle) => updateDocument((doc) => setLineStyle(doc, line.id, lineStyle))}
                />
                <LayerField
                    layer={line.layer}
                    canMove={(move) => moveLineLayer(document, line.id, move) !== document}
                    onMove={(move) => updateDocument((doc) => moveLineLayer(doc, line.id, move))}
                />
                {service && (
                    <LinkSection label="Service">
                        <ServiceLink
                            service={service}
                            onOpen={onOpenService}
                        />
                    </LinkSection>
                )}
            </Fields>
        );
    }

    if (selected.kind === "transfer") {
        const transfer = getTransfer(document, selected);
        if (!transfer) return null;
        const stations = joinedStations(document, transfer);
        const hideLabels = (of: readonly Station[], hidden: boolean) =>
            updateDocument((doc) =>
                setLabelsHidden(
                    doc,
                    of.map((s) => s.id),
                    hidden,
                ),
            );
        const labelButton = (station: Station) => (
            <LabelVisibilityButton
                hidden={station.label.hidden ?? false}
                of={singleLine(station.label.name)}
                onChange={(hidden) => hideLabels([station], hidden)}
            />
        );
        /** Hides every label while any is shown, and otherwise shows them all. */
        const allLabelsButton = (
            <LabelVisibilityButton
                hidden={stations.every((s) => s.label.hidden)}
                onChange={(hidden) => hideLabels(stations, hidden)}
            />
        );
        if (transfer.kind === "blob") {
            return (
                <Fields onDone={onDone}>
                    <LinkSection
                        label="Stations"
                        action={allLabelsButton}
                    >
                        {stations.map((station) => (
                            <StationLink
                                key={station.id}
                                station={station}
                                onSelect={onSelect}
                                action={labelButton(station)}
                            />
                        ))}
                    </LinkSection>
                    <ActionButton
                        action="add-to-blob"
                        onClick={() => onAddToBlob(transfer.id)}
                    >
                        Add Station
                    </ActionButton>
                    <DeleteTransferButton onClick={() => updateDocument((doc) => deleteTransfer(doc, transfer.id))} />
                </Fields>
            );
        }
        return (
            <Fields onDone={onDone}>
                {transfer.kind === "thin" ? (
                    <TrunkField
                        trunk={transfer.trunk}
                        onChange={(trunk) => updateDocument((doc) => setTransferTrunk(doc, transfer.id, trunk))}
                    />
                ) : (
                    <BendField
                        bend={transfer.bend}
                        onChange={(bend) => updateDocument((doc) => setTransferBend(doc, transfer.id, bend))}
                    />
                )}
                <LinkSection
                    label="Bullets"
                    action={allLabelsButton}
                >
                    {transferBullets(document, transfer).map(({ bullet, station }) => (
                        <BulletLink
                            key={bullet.id}
                            bullet={bullet}
                            text={singleLine(station.label.name)}
                            onSelect={onSelect}
                            action={labelButton(station)}
                        />
                    ))}
                </LinkSection>
                {transfer.kind === "thin" && (
                    <ActionButton
                        action="add-branch"
                        onClick={() => onAddBranch(transfer.id)}
                    >
                        Add Branch
                    </ActionButton>
                )}
                <DeleteTransferButton onClick={() => updateDocument((doc) => deleteTransfer(doc, transfer.id))} />
            </Fields>
        );
    }

    const bullet = getBullet(document, selected);
    if (!bullet) return null;
    const station = getBulletStation(document, bullet);
    return (
        <Fields onDone={onDone}>
            <BulletFields
                bullet={bullet}
                onChange={(next) => updateDocument((doc) => replaceBullet(doc, next))}
                autoFocusSymbol
            />
            {station && (
                <LinkSection label="Station">
                    <StationLink
                        station={station}
                        onSelect={onSelect}
                    />
                </LinkSection>
            )}
        </Fields>
    );
}

function DeleteTransferButton({ onClick }: { onClick: () => void }): JSX.Element {
    return (
        <ActionButton
            action="delete-transfer"
            color="error"
            onClick={onClick}
        >
            Delete Transfer
        </ActionButton>
    );
}

/** The stations a transfer joins, in its order. */
function joinedStations(document: MapDocument, transfer: Transfer): Station[] {
    return transferStations(document, transfer).flatMap((id) => document.stations.find((s) => s.id === id) ?? []);
}

/** The bullets a transfer between bullets joins, in its order, with their stations. */
function transferBullets(
    document: MapDocument,
    transfer: ThinTransfer | DottedTransfer,
): { bullet: Bullet; station: Station }[] {
    return transfer.bullets.flatMap((id) => {
        const bullet = getBullet(document, { kind: "bullet", id });
        const station = bullet && getBulletStation(document, bullet);
        return station ? [{ bullet, station }] : [];
    });
}

type StationInspectorProps = {
    document: MapDocument;
    station: Station;
    /** Called with each valid name as it is typed. */
    onRename: (name: string) => void;
    onHideLabel: (hidden: boolean) => void;
    onAlign: (align: LabelAlign) => void;
    onSelect: (ref: ElementRef) => void;
    onDone: () => void;
    onAddBullet: () => void;
    onMove: () => void;
    onMoveLabel: () => void;
    onRotate: () => void;
    onMoveAnchor: () => void;
    /** Called once the user confirms deleting the station. */
    onDelete: () => void;
};

function StationInspector({
    document,
    station,
    onRename,
    onHideLabel,
    onAlign,
    onSelect,
    onDone,
    onAddBullet,
    onMove,
    onMoveLabel,
    onRotate,
    onMoveAnchor,
    onDelete,
}: StationInspectorProps): JSX.Element {
    // Kept apart from the document so the field can be blank for a moment
    // while the document keeps the last valid name.
    const [name, setName] = useState(station.label.name);
    const valid = isValidStationName(name);
    const [deleting, setDeleting] = useState(false);
    const transfers = stationTransfers(document, station.id);

    return (
        <>
            <Fields
                onDone={onDone}
                doneDisabled={!valid}
            >
                <Box sx={{ display: "flex", alignItems: "flex-start", gap: 0.5 }}>
                    <TextField
                        label="Station name"
                        size="small"
                        fullWidth
                        autoFocus
                        multiline
                        value={name}
                        error={!valid}
                        helperText={valid ? "Shift+Enter for a new line" : "A station needs a name"}
                        onChange={(e) => {
                            const next = e.target.value;
                            setName(next);
                            if (isValidStationName(next)) onRename(next);
                        }}
                    />
                    <LabelVisibilityButton
                        hidden={station.label.hidden ?? false}
                        of={singleLine(station.label.name)}
                        onChange={onHideLabel}
                    />
                </Box>
                <LabelAlignField
                    align={station.label.align}
                    onChange={onAlign}
                />
                <LinkSection label="Bullets">
                    {station.bullets.map((bullet) => (
                        <BulletLink
                            key={bullet.id}
                            bullet={bullet}
                            onSelect={onSelect}
                        />
                    ))}
                </LinkSection>
                {transfers.length > 0 && (
                    <LinkSection label="Transfers">
                        {transfers.map((transfer) => (
                            <Link
                                key={transfer.id}
                                text={joinedStations(document, transfer)
                                    .filter((joined) => joined.id !== station.id)
                                    .map((joined) => singleLine(joined.label.name))
                                    .join(", ")}
                                onClick={() => onSelect({ kind: "transfer", id: transfer.id })}
                            />
                        ))}
                    </LinkSection>
                )}
                <ActionButton
                    action="add-bullet"
                    onClick={onAddBullet}
                >
                    Add Bullet
                </ActionButton>
                <ActionButton
                    action="move-station"
                    onClick={onMove}
                >
                    Move Station
                </ActionButton>
                <ActionButton
                    action="move-label"
                    onClick={onMoveLabel}
                >
                    Move Label
                </ActionButton>
                <ActionButton
                    action="rotate-station"
                    onClick={onRotate}
                >
                    Rotate Station
                </ActionButton>
                <ActionButton
                    action="move-anchor"
                    onClick={onMoveAnchor}
                >
                    Move Anchor
                </ActionButton>
                <ActionButton
                    action="delete-station"
                    color="error"
                    onClick={() => setDeleting(true)}
                >
                    Delete Station
                </ActionButton>
            </Fields>
            {/* Outside the fields, so that Enter in the pop-up does not also close the inspector. */}
            <DeleteStationDialog
                open={deleting}
                document={document}
                station={station}
                onDelete={onDelete}
                onCancel={() => setDeleting(false)}
            />
        </>
    );
}

type ActionButtonProps = {
    /** Marks the button as an action, so Enter on it presses it instead of closing the dialog. */
    action: string;
    onClick: () => void;
    /** Error marks an action that deletes something. */
    color?: "primary" | "error";
    children: ReactNode;
};

/** A button in an inspector that acts on what is inspected, such as by starting another tool. */
function ActionButton({ action, onClick, color = "primary", children }: ActionButtonProps): JSX.Element {
    return (
        <Button
            size="small"
            variant="outlined"
            color={color}
            data-action={action}
            onClick={onClick}
        >
            {children}
        </Button>
    );
}

type LinkSectionProps = {
    label: string;
    /** A button across from the caption, for all the rows. */
    action?: ReactNode;
    children: ReactNode;
};

/** A captioned list of links to other elements. */
function LinkSection({ label, action, children }: LinkSectionProps): JSX.Element {
    return (
        <Box>
            <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <Typography
                    variant="caption"
                    color="text.secondary"
                    component="div"
                >
                    {label}
                </Typography>
                {action}
            </Box>
            <List
                dense
                disablePadding
                aria-label={label}
            >
                {children}
            </List>
        </Box>
    );
}

type LinkProps = {
    icon?: ReactNode;
    text: string;
    onClick: () => void;
    /** A button beside the link, for the element it leads to. */
    action?: ReactNode;
};

/** One row of a LinkSection: opens another element's inspector, or a service's dialog. */
function Link({ icon, text, onClick, action }: LinkProps): JSX.Element {
    const link = (
        // Marked as an action so Enter on it follows the link instead of closing the dialog.
        <ListItemButton
            data-action="link"
            onClick={onClick}
            sx={{ borderRadius: 1, px: 1, minWidth: 0 }}
        >
            {icon && <ListItemIcon sx={{ minWidth: LINK_ICON_PX + 12 }}>{icon}</ListItemIcon>}
            <ListItemText
                primary={text}
                slotProps={{ primary: { noWrap: true } }}
            />
            <ChevronRightIcon
                fontSize="small"
                color="action"
            />
        </ListItemButton>
    );
    return (
        <Box
            component="li"
            sx={{ display: "flex", alignItems: "center" }}
        >
            {link}
            {action}
        </Box>
    );
}

type StationLinkProps = {
    station: Station;
    onSelect: (ref: ElementRef) => void;
    action?: ReactNode;
};

function StationLink({ station, onSelect, action }: StationLinkProps): JSX.Element {
    return (
        <Link
            text={singleLine(station.label.name)}
            onClick={() => onSelect({ kind: "stationLabel", station: station.id })}
            action={action}
        />
    );
}

function ServiceLink({ service, onOpen }: { service: Service; onOpen: (service: string) => void }): JSX.Element {
    return (
        <Link
            icon={
                <BulletIcon
                    bullet={serviceAppearance(service)}
                    size={LINK_ICON_PX}
                />
            }
            text={serviceTooltip(service)}
            onClick={() => onOpen(service.id)}
        />
    );
}

type BulletLinkProps = {
    bullet: Bullet;
    /** What to call it, if not by its symbol. */
    text?: string;
    onSelect: (ref: ElementRef) => void;
    action?: ReactNode;
};

function BulletLink({ bullet, text, onSelect, action }: BulletLinkProps): JSX.Element {
    return (
        <Link
            icon={
                <BulletIcon
                    bullet={bullet}
                    size={LINK_ICON_PX}
                />
            }
            text={text ?? (bullet.symbol === "" ? "No symbol" : `${bullet.symbol} bullet`)}
            onClick={() => onSelect({ kind: "bullet", id: bullet.id })}
            action={action}
        />
    );
}
