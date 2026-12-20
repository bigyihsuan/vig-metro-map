import Typography from "@mui/material/Typography";
import type { JSX } from "react/jsx-runtime";
import "./App.css";
import InfiniteGrid from "./components/InfiniteGrid";
import Sidebar, { SidebarSection } from "./components/Sidebar";

export default function App(): JSX.Element {
    return (
        <div className="app-shell">
            <Sidebar>
                <SidebarSection label="Map">
                    <Typography variant="body2" color="text.secondary">
                        No tools yet.
                    </Typography>
                </SidebarSection>
            </Sidebar>
            <main className="map-workspace">
                <InfiniteGrid />
            </main>
        </div>
    );
}
