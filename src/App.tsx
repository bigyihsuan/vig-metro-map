import type { JSX } from "react/jsx-runtime";
import "./App.css";
import Grid from "./components/Grid";
import Bullet from "./components/bullets/Bullet";
import { ViewportProvider } from "./components/ViewportContext";
import RegularBullet from "./components/bullets/RegularBullet";
import ExpressBullet from "./components/bullets/ExpressBullet";
import LimitedBullet from "./components/bullets/LimitedBullet";
import BusReplacementBullet from "./components/bullets/BusReplacementBullet";
import TrunkTransfer from "./components/transfers/TrunkTransfer";
import ThinTransfer from "./components/transfers/ThinTransfer";

export default function App(): JSX.Element {
    return (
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
                <RegularBullet coordinate={{ x: 0, y: 0 }} letter={"a"} />
                <ExpressBullet coordinate={{ x: 0, y: 1 }} letter={"A"} />
                <LimitedBullet coordinate={{ x: 0, y: 2 }} letter={"b"} />
                <Bullet coordinate={{ x: 0, y: 3 }} letter={"o"} />
                <TrunkTransfer>
                    <RegularBullet coordinate={{ x: 0, y: 4 }} letter={"7"} />
                    <ExpressBullet coordinate={{ x: 1, y: 5 }} letter={"7"} />
                </TrunkTransfer>
                <Bullet coordinate={{ x: 0, y: 5 }} letter={"🏳️‍⚧️"} />
                <Bullet coordinate={{ x: 0, y: 6 }} letter={"\u1E9B\u0323"} />
                <BusReplacementBullet coordinate={{ x: 0, y: 7 }} letter={"·"} />

                <TrunkTransfer>
                    <RegularBullet coordinate={{ x: 2, y: 0 }} letter={"A"} />
                    <RegularBullet coordinate={{ x: 3, y: 0 }} letter={"C"} />
                    <RegularBullet coordinate={{ x: 4, y: 0 }} letter={"E"} />
                </TrunkTransfer>

                <ThinTransfer>
                    <RegularBullet coordinate={{ x: 4, y: 3 }} letter={"M"} />
                    <TrunkTransfer>
                        <RegularBullet coordinate={{ x: 5, y: 5 }} letter={"F"} />
                        <RegularBullet coordinate={{ x: 5, y: 6 }} letter={"E"} />
                    </TrunkTransfer>
                    <RegularBullet coordinate={{ x: 5, y: 8 }} letter={"G"} />
                </ThinTransfer>
            </svg>
        </ViewportProvider>
    );
}
