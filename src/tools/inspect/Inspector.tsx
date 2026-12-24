import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import List from "@mui/material/List";
import ListItemButton from "@mui/material/ListItemButton";
import ListItemIcon from "@mui/material/ListItemIcon";
import ListItemText from "@mui/material/ListItemText";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { useState, type KeyboardEvent, type ReactNode } from "react";
import type { JSX } from "react/jsx-runtime";
import BulletFields from "../../components/BulletFields";
import BulletIcon from "../../components/BulletIcon";
import ColorField from "../../components/ColorField";
import LabelAlignField from "../../components/LabelAlignField";
import type { Bullet } from "../../model/bullet";
import type { MapDocument } from "../../model/document";
import {
    alignStationLabel,
    getBullet,
    getBulletStation,
    getLine,
    getStation,
    renameStation,
    replaceBullet,
    type ElementRef,
} from "../../model/elementRef";
import { recolorLine } from "../../model/line";
import type { Selection } from "../../model/selection";
import { isValidStationName, type LabelAlign, type Station } from "../../model/station";
import type { ToolContext } from "../tool";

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
    /** Starts the Move tool carrying the stations with these IDs. */
    onMove: (stations: readonly string[]) => void;
    /** Starts the Rotate tool for the stations with these IDs. */
    onRotate: (stations: readonly string[]) => void;
    /** Starts the Move Anchor tool for the station with this ID. */
    onMoveAnchor: (station: string) => void;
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
                    onClick={() => onMove(selected.stations)}>
                    Move Group
                </ActionButton>
                <ActionButton
                    action="rotate-group"
                    onClick={() => onRotate(selected.stations)}>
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
                station={station}
                onRename={(name) => updateDocument((doc) => renameStation(doc, station.id, name))}
                onAlign={(align) => updateDocument((doc) => alignStationLabel(doc, station.id, align))}
                onSelect={onSelect}
                onDone={onDone}
                onAddBullet={() => onAddBullet(station.id)}
                onMove={() => onMove([station.id])}
                onRotate={() => onRotate([station.id])}
                onMoveAnchor={() => onMoveAnchor(station.id)}
            />
        );
    }

    if (selected.kind === "line") {
        const line = getLine(document, selected);
        if (!line) return null;
        return (
            <Fields onDone={onDone}>
                <ColorField
                    color={line.color}
                    onChange={(color) => updateDocument((doc) => recolorLine(doc, line.id, color))}
                />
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

type StationInspectorProps = {
    station: Station;
    /** Called with each valid name as it is typed. */
    onRename: (name: string) => void;
    onAlign: (align: LabelAlign) => void;
    onSelect: (ref: ElementRef) => void;
    onDone: () => void;
    onAddBullet: () => void;
    onMove: () => void;
    onRotate: () => void;
    onMoveAnchor: () => void;
};

function StationInspector({
    station,
    onRename,
    onAlign,
    onSelect,
    onDone,
    onAddBullet,
    onMove,
    onRotate,
    onMoveAnchor,
}: StationInspectorProps): JSX.Element {
    // Kept apart from the document so the field can be blank for a moment
    // while the document keeps the last valid name.
    const [name, setName] = useState(station.label.name);
    const valid = isValidStationName(name);

    return (
        <Fields
            onDone={onDone}
            doneDisabled={!valid}>
            <TextField
                label="Station name"
                size="small"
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
            <ActionButton
                action="add-bullet"
                onClick={onAddBullet}>
                Add Bullet
            </ActionButton>
            <ActionButton
                action="move-station"
                onClick={onMove}>
                Move Station
            </ActionButton>
            <ActionButton
                action="rotate-station"
                onClick={onRotate}>
                Rotate Station
            </ActionButton>
            <ActionButton
                action="move-anchor"
                onClick={onMoveAnchor}>
                Move Anchor
            </ActionButton>
        </Fields>
    );
}

type ActionButtonProps = {
    /** Marks the button as an action, so Enter on it presses it instead of closing the dialog. */
    action: string;
    onClick: () => void;
    children: ReactNode;
};

/** A button in an inspector that starts another tool. */
function ActionButton({ action, onClick, children }: ActionButtonProps): JSX.Element {
    return (
        <Button
            size="small"
            variant="outlined"
            data-action={action}
            onClick={onClick}>
            {children}
        </Button>
    );
}

/** A captioned list of links to other elements. */
function LinkSection({ label, children }: { label: string; children: ReactNode }): JSX.Element {
    return (
        <Box>
            <Typography
                variant="caption"
                color="text.secondary"
                component="div">
                {label}
            </Typography>
            <List
                dense
                disablePadding
                aria-label={label}>
                {children}
            </List>
        </Box>
    );
}

type LinkProps = {
    icon?: ReactNode;
    text: string;
    onClick: () => void;
};

/** One row of a LinkSection: opens another element's inspector. */
function Link({ icon, text, onClick }: LinkProps): JSX.Element {
    return (
        // Marked as an action so Enter on it follows the link instead of closing the dialog.
        <ListItemButton
            data-action="link"
            onClick={onClick}
            sx={{ borderRadius: 1, px: 1 }}>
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
}

function StationLink({ station, onSelect }: { station: Station; onSelect: (ref: ElementRef) => void }): JSX.Element {
    return (
        <Link
            // Shown on one line; the name's line breaks are only for the map.
            text={station.label.name.replace(/\s*\n\s*/g, " ")}
            onClick={() => onSelect({ kind: "stationLabel", station: station.id })}
        />
    );
}

function BulletLink({ bullet, onSelect }: { bullet: Bullet; onSelect: (ref: ElementRef) => void }): JSX.Element {
    return (
        <Link
            icon={
                <BulletIcon
                    bullet={bullet}
                    size={LINK_ICON_PX}
                />
            }
            text={bullet.symbol === "" ? "No symbol" : `${bullet.symbol} bullet`}
            onClick={() => onSelect({ kind: "bullet", id: bullet.id })}
        />
    );
}

type FieldsProps = {
    children: ReactNode;
    onDone: () => void;
    /** Blocks Enter from closing while true. */
    doneDisabled?: boolean;
};

/** Lays out an inspector's fields; Enter anywhere in them, except on a link, calls `onDone`. */
function Fields({ children, onDone, doneDisabled = false }: FieldsProps): JSX.Element {
    const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
        // Shift+Enter is left alone, for line breaks in multi-line fields.
        if (e.key !== "Enter" || e.shiftKey) return;
        if ((e.target as HTMLElement).closest("[data-action]")) return;
        e.preventDefault();
        if (!doneDisabled) onDone();
    };

    return (
        <Stack
            spacing={2}
            sx={{ p: 2 }}
            onKeyDown={onKeyDown}>
            {children}
            <Button
                variant="contained"
                size="small"
                onClick={onDone}
                sx={{ alignSelf: "flex-end" }}>
                Done
            </Button>
        </Stack>
    );
}
