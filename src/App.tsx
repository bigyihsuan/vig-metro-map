import type { JSX } from "react/jsx-runtime";
import "./App.css";
import Grid from "./components/Grid";
import { ViewportProvider } from "./components/ViewportContext";
import RegularBullet from "./components/bullets/RegularBullet";
import ExpressBullet from "./components/bullets/ExpressBullet";
import TrunkTransfer from "./components/transfers/TrunkTransfer";
import ThinTransfer from "./components/transfers/ThinTransfer";
import Station from "./components/station/Station";
import { M3eToolbar } from "@m3e/react/toolbar";
import { M3eIcon } from "@m3e/react/icon";
import { M3eIconButton } from "@m3e/react/icon-button";
import "@m3e/icons";
import { M3eTooltip } from "@m3e/react/tooltip";

export default function App(): JSX.Element {
    return (
        <div id="container">
            <ViewportProvider>
                <Grid />
                <svg
                    aria-hidden="true"
                    style={{
                        position: "fixed",
                        inset: 0,
                        width: "100vw",
                        height: "100vh",
                        zIndex: 1,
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

            <div id="toolbar">
                <M3eToolbar elevated={true} shape="rounded">
                    <M3eIconButton id="add-bullet" variant="filled">
                        <M3eIcon name="add"></M3eIcon>
                    </M3eIconButton>
                    <M3eIconButton id="add-line">
                        <M3eIcon name="route"></M3eIcon>
                    </M3eIconButton>
                    <M3eTooltip htmlFor="add-bullet">Add Bullet</M3eTooltip>
                    <M3eTooltip htmlFor="add-line">Add Line</M3eTooltip>
                </M3eToolbar>
            </div>
        </div>
    );
}
