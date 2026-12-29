import type { JSX } from "react/jsx-runtime";
import { Color } from "../constants/colors";
import { BLOB_HALF_WIDTH, BLOB_OUTLINE, CELL_PX, DOTTED_TRANSFER_WIDTH, THIN_TRANSFER_WIDTH } from "../constants/units";
import type { MapDocument } from "../model/document";
import { elementRefProps, type ElementRef } from "../model/elementRef";
import { TRANSFER_REACH, transferDrawOrder, transferPath, type TransferPath } from "../model/transfer";
import BlobShape from "./BlobShape";
import { transferDots, transferPathData } from "./transferPathData";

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

/** Renders a transfer in world coordinates. The ends of a thin one are at the centers of its bullets, to be covered by them. */
export function TransferView({ path, ghost = false, elementRef }: TransferViewProps): JSX.Element {
    if (path.kind === "blob") {
        return (
            <g
                opacity={ghost ? GHOST_OPACITY : undefined}
                {...(elementRef && elementRefProps(elementRef))}
            >
                <BlobShape
                    spine={path.spine}
                    halfWidthPx={BLOB_HALF_WIDTH}
                    color={Color.BLACK}
                />
                <BlobShape
                    spine={path.spine}
                    halfWidthPx={BLOB_HALF_WIDTH - BLOB_OUTLINE}
                    // TODO: base tile background
                    color={Color.WHITE}
                />
            </g>
        );
    }
    const d = transferPathData(path);
    return (
        <>
            <g opacity={ghost ? GHOST_OPACITY : undefined}>
                {path.kind === "thin" ? (
                    <path
                        d={d}
                        fill="none"
                        stroke={Color.BLACK}
                        strokeWidth={THIN_TRANSFER_WIDTH}
                    />
                ) : (
                    transferDots(path).map((dot, i) => (
                        <circle
                            key={i}
                            cx={dot.x * CELL_PX}
                            cy={dot.y * CELL_PX}
                            r={DOTTED_TRANSFER_WIDTH / 2}
                            fill={Color.BLACK}
                        />
                    ))
                )}
            </g>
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
            {transferDrawOrder(document).map((transfer) => {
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
