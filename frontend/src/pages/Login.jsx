import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import useAuth from "../context/useAuth";
import Brand from "../components/Brand";
import { errorMessage } from "../services/api";

export default function Login() {
    const { login, notice } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);

    async function submit(event) {
        event.preventDefault();
        setError("");
        setBusy(true);
        try {
            await login({ email, password });
            navigate("/dashboard", { replace: true });
        } catch (error) {
            setError(errorMessage(error, "Could not sign in. Try again."));
        } finally {
            setBusy(false);
        }
    }

    return <main className="auth-page">
        <Brand />
        <form className="auth-card" onSubmit={submit}>
            <h1>Sign in</h1><p>Access your DepositDesk workspace.</p>
            {(notice || location.state?.registered) && <p role="status" className="notice">
                {location.state?.registered ? "Account created. Sign in to continue." : notice}</p>}
            {error && <p role="alert" className="error">{error}</p>}
            <label>Email address<input type="email" autoComplete="email" value={email}
                onChange={e => setEmail(e.target.value)} required /></label>
            <label>Password<input type="password" autoComplete="current-password" value={password}
                onChange={e => setPassword(e.target.value)} required /></label>
            <button disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
            <p>New to DepositDesk? <Link to="/register">Create an account</Link></p>
        </form>
    </main>;
}
