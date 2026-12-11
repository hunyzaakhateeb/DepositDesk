import { NavLink } from "react-router-dom";
import { LayoutDashboard, Building2, Users, ClipboardCheck, ClipboardList, Wallet, Receipt, FileText, UserCircle } from "lucide-react";
import useAuth from "../context/useAuth";
import Brand from "./Brand";

export default function Sidebar({ open, onNavigate }) {
    const { user } = useAuth();
    const landlord = user.role === "landlord";
    const groups = [
        ["Workspace", [
            ["/dashboard", "Dashboard", LayoutDashboard],
            ["/properties", landlord ? "Properties" : "My rentals", Building2],
            ["/tenants", landlord ? "Tenancies" : "My tenancies", Users]
        ]],
        ["Handover", [
            ["/move-in", "Move-in inspection", ClipboardList],
            ["/move-out", "Move-out inspection", ClipboardCheck],
            ["/deposits", "Security deposits", Wallet],
            ["/refunds", "Refund tracking", Receipt],
            ["/reports", "Handover reports", FileText]
        ]],
        ["Account", [["/profile", "Profile", UserCircle]]]
    ];

    return <aside id="workspace-menu" className={`sidebar${open ? " is-open" : ""}`}>
        <div className="sidebar-brand"><Brand to="/dashboard" /></div>
        <nav aria-label="Workspace navigation">
            {groups.map(([label, links]) => <div className="nav-group" key={label}>
                <p>{label}</p>
                {links.map(([path, title, Icon]) => <NavLink key={path} to={path} onClick={onNavigate}>
                    <Icon size={17} />{title}
                </NavLink>)}
            </div>)}
        </nav>
    </aside>;
}
