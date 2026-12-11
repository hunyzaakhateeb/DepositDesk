import { useEffect, useState } from "react";
import api from "../services/api";

import { AuthContext } from "./useAuth";

export function AuthProvider({ children }) {
    const [user, setUser] = useState(() => {
        try {
            return localStorage.getItem("token") ? JSON.parse(localStorage.getItem("user")) : null;
        } catch {
            return null;
        }
    });
    const [notice, setNotice] = useState("");

    const updateUser = profile => {
        localStorage.setItem("user", JSON.stringify(profile));
        setUser(profile);
    };

    const logout = () => {
        localStorage.removeItem("token");
        localStorage.removeItem("user");
        setUser(null);
    };

    useEffect(() => {
        const expire = () => {
            logout();
            setNotice("Your session expired. Please sign in again.");
        };
        window.addEventListener("session-expired", expire);
        return () => window.removeEventListener("session-expired", expire);
    }, []);

    const login = async data => {
        const res = await api.post("/auth/login", data);
        localStorage.setItem("token", res.data.token);
        updateUser(res.data.user);
        setNotice("");
    };

    return (
        <AuthContext.Provider value={{ user, login, logout, updateUser, notice }}>
            {children}
        </AuthContext.Provider>
    );
}
