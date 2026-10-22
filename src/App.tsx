import type { JSX } from "react/jsx-runtime";
import "./App.css";
import Grid from "./components/Grid";
import { ViewportProvider } from "./components/ViewportContext";
import RegularBullet from "./components/bullets/RegularBullet";
import ExpressBullet from "./components/bullets/ExpressBullet";
import TrunkTransfer from "./components/transfers/TrunkTransfer";
import ThinTransfer from "./components/transfers/ThinTransfer";
import Station from "./components/station/Station";
// import { useState } from "react";

// type EditorState = "none" | "adding-bullet" | "adding-line";

export default function App(): JSX.Element {
    // const [editorState, setEditorState] = useState<EditorState>("none");

    return (
        <>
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
        </>
    );
}
