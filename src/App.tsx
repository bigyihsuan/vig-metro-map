import type { JSX } from "react/jsx-runtime";
import "./App.css";
import InfiniteGrid from "./components/InfiniteGrid";

export default function App(): JSX.Element {
    return (
        <div className="app-shell">
            <main className="map-workspace">
                <InfiniteGrid />
            </main>
        </div>
    );
}
