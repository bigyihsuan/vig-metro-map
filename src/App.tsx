import type { JSX } from "react/jsx-runtime";
import "./App.css";
import Grid from "./components/Grid";
import Bullet from "./components/Bullet";
import { ViewportProvider } from "./components/ViewportContext";

export default function App(): JSX.Element {
    return (
        <ViewportProvider>
            <Grid />
            <div style={{ position: "relative", zIndex: 1, pointerEvents: "none" }}>
                <Bullet coordinate={{ x: 0, y: 0 }} />
            </div>
        </ViewportProvider>
    );
}
