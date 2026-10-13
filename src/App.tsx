import type { JSX } from "react/jsx-runtime";
import "./App.css";
import Grid from "./components/Grid";
import Bullet from "./components/Bullet/Bullet";
import { ViewportProvider } from "./components/ViewportContext";
import RegularBullet from "./components/Bullet/RegularBullet";
import ExpressBullet from "./components/Bullet/ExpressBullet";
import LimitedBullet from "./components/Bullet/LimitedBullet";
import BusReplacementBullet from "./components/Bullet/BusReplacementBullet";
import BulletGroup from "./components/BulletGroup/BulletGroup";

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
                <Bullet coordinate={{ x: 0, y: 4 }} letter={"7"} />
                <Bullet coordinate={{ x: 0, y: 5 }} letter={"🏳️‍⚧️"} />
                <Bullet coordinate={{ x: 0, y: 6 }} letter={"\u1E9B\u0323"} />
                <BusReplacementBullet coordinate={{ x: 0, y: 7 }} letter={"·"} />

                <BulletGroup>
                    <Bullet coordinate={{ x: 2, y: 0 }} letter={"A"} />
                    <Bullet coordinate={{ x: 3, y: 0 }} letter={"C"} />
                    <Bullet coordinate={{ x: 4, y: 0 }} letter={"E"} />
                </BulletGroup>
            </svg>
        </ViewportProvider>
    );
}
