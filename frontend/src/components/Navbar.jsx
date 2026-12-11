import { Menu, X, LogOut } from "lucide-react";
import useAuth from "../context/useAuth";
import { Link, useNavigate } from "react-router-dom";

export default function Navbar({ open, onToggle }) {
    const { user, logout } = useAuth();
    const navigate = useNavigate();
    return <header className="navbar">
        <button className="secondary menu-toggle" onClick={onToggle}
            aria-expanded={open} aria-controls="workspace-menu" aria-label={open ? "Close navigation" : "Open navigation"}>
            {open ? <X size={20} /> : <Menu size={20} />}
        </button>
        <Link to="/profile" className="account-link">
            <span className="avatar">{user.name.trim().charAt(0).toUpperCase()}</span>
            <span><strong>{user.name}</strong><small>{user.role}</small></span>
        </Link>
        <button className="secondary" onClick={() => { logout(); navigate("/login"); }}>
            <LogOut size={16} /> Sign out
        </button>
    </header>;
}
