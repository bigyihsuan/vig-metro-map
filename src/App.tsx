import type { JSX } from "react/jsx-runtime";
import "./App.css";
import Grid from "./components/Grid";
import Bullet from "./components/Bullet/Bullet";
import { ViewportProvider } from "./components/ViewportContext";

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
                <Bullet coordinate={{ x: 0, y: 0 }} letter={"A"} color={"black"} />
                <Bullet coordinate={{ x: -1, y: -1 }} letter={"B"} color={"white"} />
                <Bullet coordinate={{ x: -0, y: -1 }} letter={"C"} color={"black"} />
                <Bullet coordinate={{ x: -1, y: 0 }} letter={"D"} color={"white"} />
                <Bullet coordinate={{ x: 1, y: 0 }} letter={"Á"} color={"black"} />
                <Bullet coordinate={{ x: 0, y: 1 }} letter={"🏳️‍⚧️"} color={"white"} />
                <Bullet coordinate={{ x: 1, y: 1 }} letter={"\u1E9B\u0323"} color={"black"} />
            </svg>
        </ViewportProvider>
    );
}
