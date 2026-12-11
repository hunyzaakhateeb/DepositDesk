import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";

import Layout from "./components/Layout";
import ProtectedRoute from "./components/ProtectedRoute";

import Home from "./pages/Home";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Dashboard from "./pages/Dashboard";
import Properties from "./pages/Properties";
import PropertyDetails from "./pages/PropertyDetails";
import Tenants from "./pages/Tenants";
import MoveIn from "./pages/MoveIn";
import MoveOut from "./pages/MoveOut";
import Deposits from "./pages/Deposits";
import Refunds from "./pages/Refunds";
import Reports from "./pages/Reports";
import Profile from "./pages/Profile";

import "./styles/global.css";

export default function App() {
    return (
        <BrowserRouter>
            <AuthProvider>
                <Routes>
                    <Route path="/" element={<Home />} />
                    <Route path="/login" element={<Login />} />
                    <Route path="/register" element={<Register />} />

                    <Route element={<ProtectedRoute />}>
                        <Route element={<Layout />}>
                            <Route path="/dashboard" element={<Dashboard />} />
                            <Route path="/properties" element={<Properties />} />
                            <Route path="/properties/:id" element={<PropertyDetails />} />
                            <Route path="/tenants" element={<Tenants />} />
                            <Route path="/move-in" element={<MoveIn />} />
                            <Route path="/move-out" element={<MoveOut />} />
                            <Route path="/deposits" element={<Deposits />} />
                            <Route path="/refunds" element={<Refunds />} />
                            <Route path="/reports" element={<Reports />} />
                            <Route path="/profile" element={<Profile />} />
                        </Route>
                    </Route>

                    <Route path="*" element={<Home />} />
                </Routes>
            </AuthProvider>
        </BrowserRouter>
    );
}