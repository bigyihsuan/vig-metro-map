import type { JSX } from "react/jsx-runtime";
import { Color } from "../constants/colors";
import { CELL_PX, THIN_TRANSFER_WIDTH } from "../constants/units";
import type { MapDocument } from "../model/document";
import { elementRefProps, type ElementRef } from "../model/elementRef";
import { TRANSFER_REACH, transferPath, type TransferPath } from "../model/transfer";
import { transferPathData } from "./transferPathData";

const GHOST_OPACITY = 0.4;
/** Width of the area that takes clicks for a transfer, as it is too thin to hit with ease. */
const HIT_WIDTH_PX = CELL_PX * TRANSFER_REACH * 2;

type TransferViewProps = {
    path: TransferPath;
    /** Draw translucent, as a placement preview. */
    ghost?: boolean;
    /** Makes the transfer clickable, reporting this ref when clicked. */
    elementRef?: ElementRef;
};

/** Renders a thin transfer in world coordinates. Its ends are at the centers of its bullets, to be covered by them. */
export function TransferView({ path, ghost = false, elementRef }: TransferViewProps): JSX.Element {
    const d = transferPathData(path);
    return (
        <>
            <path
                d={d}
                fill="none"
                stroke={Color.BLACK}
                strokeWidth={THIN_TRANSFER_WIDTH}
                opacity={ghost ? GHOST_OPACITY : undefined}
            />
            {elementRef && (
                <path
                    d={d}
                    fill="none"
                    stroke="transparent"
                    strokeWidth={HIT_WIDTH_PX}
                    {...elementRefProps(elementRef)}
                />
            )}
        </>
    );
}

type TransfersViewProps = {
    document: MapDocument;
    /** Makes the transfers clickable. */
    inspectable?: boolean;
};

/** Renders a document's transfers between stations. */
export default function TransfersView({ document, inspectable = false }: TransfersViewProps): JSX.Element {
    return (
        <>
            {document.transfers.map((transfer) => {
                const path = transferPath(document, transfer);
                return (
                    path && (
                        <TransferView
                            key={transfer.id}
                            path={path}
                            elementRef={inspectable ? { kind: "transfer", id: transfer.id } : undefined}
                        />
                    )
                );
            })}
        </>
    );
}
