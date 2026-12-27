import FileDownloadIcon from "@mui/icons-material/FileDownload";
import FileUploadIcon from "@mui/icons-material/FileUpload";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogContentText from "@mui/material/DialogContentText";
import DialogTitle from "@mui/material/DialogTitle";
import Stack from "@mui/material/Stack";
import { useRef, useState, type ChangeEvent } from "react";
import type { JSX } from "react/jsx-runtime";
import { EXPORT_FILE_NAME, STR_IMPORT_REPLACE, STR_IMPORT_UNREADABLE, STR_NEW_MAP } from "../constants/strings";
import { createMapDocument, type MapDocument } from "../model/document";
import { DocumentParseError, parseDocument, serializeDocument } from "../model/documentJson";
import { SidebarSection } from "./Sidebar";
import { Add } from "@mui/icons-material";

type FileSectionProps = {
    document: MapDocument;
    /** Called with the document to show in place of the current one. */
    onImport: (doc: MapDocument) => void;
};

/** What the pop-up is about: a file that could not be imported, or one that would replace unsaved changes. */
type Notice = { kind: "error"; message: string } | { kind: "replace"; doc: MapDocument; newMap: boolean };

/**
 * Sidebar section that saves the map to a JSON file and opens one. Opening a
 * file asks first if the map has changes since it was last saved or opened.
 */
export default function FileSection({ document: map, onImport }: FileSectionProps): JSX.Element {
    const inputRef = useRef<HTMLInputElement>(null);
    /** The document as last exported or imported; to begin with, the one the app opened with. */
    const [saved, setSaved] = useState(map);
    /** Kept while the pop-up closes, so it can animate. */
    const [notice, setNotice] = useState<Notice | null>(null);
    const [noticeOpen, setNoticeOpen] = useState(false);

    const show = (next: Notice) => {
        setNotice(next);
        setNoticeOpen(true);
    };
    const close = () => setNoticeOpen(false);

    const onExport = () => {
        download(serializeDocument(map), EXPORT_FILE_NAME);
        setSaved(map);
    };

    const open = (doc: MapDocument) => {
        onImport(doc);
        setSaved(doc);
    };

    const onFileChosen = async (e: ChangeEvent<HTMLInputElement>) => {
        const input = e.currentTarget;
        const file = input.files?.[0];
        if (!file) return;
        try {
            const doc = parseDocument(await file.text());
            if (map === saved) open(doc);
            else show({ kind: "replace", doc, newMap: false });
        } catch (error) {
            show({
                kind: "error",
                message: error instanceof DocumentParseError ? error.message : STR_IMPORT_UNREADABLE,
            });
        } finally {
            // Otherwise choosing the same file again would not count as a change.
            input.value = "";
        }
    };

    const onNew = () => {
        show({
            kind: "replace",
            doc: createMapDocument(),
            newMap: true,
        });
    };

    return (
        <SidebarSection label="File">
            <Stack
                direction="row"
                spacing={1}
            >
                <Button
                    variant="outlined"
                    size="small"
                    fullWidth
                    startIcon={<Add />}
                    onClick={onNew}
                >
                    New
                </Button>
                <Button
                    variant="outlined"
                    size="small"
                    fullWidth
                    startIcon={<FileUploadIcon />}
                    onClick={() => inputRef.current?.click()}
                >
                    Import
                </Button>
                <Button
                    variant="outlined"
                    size="small"
                    fullWidth
                    startIcon={<FileDownloadIcon />}
                    onClick={onExport}
                >
                    Export
                </Button>
            </Stack>
            <input
                ref={inputRef}
                type="file"
                accept=".json,application/json"
                hidden
                onChange={(e) => void onFileChosen(e)}
            />
            <Dialog
                open={noticeOpen}
                onClose={close}
                aria-labelledby="file-notice-title"
                aria-describedby="file-notice-text"
            >
                <DialogTitle id="file-notice-title">
                    {notice?.kind === "replace" ? "Replace this map?" : "Could not import the map"}
                </DialogTitle>
                <DialogContent>
                    <DialogContentText id="file-notice-text">
                        {notice?.kind === "error" ? notice.message : notice?.newMap ? STR_NEW_MAP : STR_IMPORT_REPLACE}
                    </DialogContentText>
                </DialogContent>
                <DialogActions>
                    <Button
                        autoFocus
                        onClick={close}
                    >
                        {notice?.kind === "replace" ? "Cancel" : "Close"}
                    </Button>
                    {notice?.kind === "replace" && (
                        <Button
                            variant="contained"
                            color="error"
                            onClick={() => {
                                open(notice.doc);
                                close();
                            }}
                        >
                            Replace
                        </Button>
                    )}
                </DialogActions>
            </Dialog>
        </SidebarSection>
    );
}

/** Has the browser save text as a JSON file. */
function download(text: string, fileName: string): void {
    const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = fileName;
    link.click();
    // Not right away, as some browsers only start reading it after the click.
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
