import type { JSX } from "react/jsx-runtime";
import "./App.css";
import Grid from "./components/Grid";
import Bullet from "./components/Bullet";

export default function App(): JSX.Element {
    return (
        <>
            <Grid />
            <div style={{ position: "relative", zIndex: 1 }}>
                <Bullet />
            </div>
        </>
    );
}
