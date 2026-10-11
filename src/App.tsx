import type { JSX } from "react/jsx-runtime";
import "./App.css";
import Grid from "./components/Grid";
import Bullet from "./components/Bullet";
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
                <Bullet coordinate={{ x: 0, y: 0 }} />
            </svg>
        </ViewportProvider>
    );
}
