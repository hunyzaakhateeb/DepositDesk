import { useState } from "react";
import { Outlet } from "react-router-dom";
import Sidebar from "./Sidebar";
import Navbar from "./Navbar";

export default function Layout() {
    const [open, setOpen] = useState(false);
    return <div className="layout" onKeyDown={e => { if (e.key === "Escape") setOpen(false); }}>
        <a className="skip-link" href="#workspace-content">Skip to content</a>
        <Navbar open={open} onToggle={() => setOpen(value => !value)} />
        <Sidebar open={open} onNavigate={() => setOpen(false)} />
        <main className="page" id="workspace-content"><Outlet /></main>
    </div>;
}
