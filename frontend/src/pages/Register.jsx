import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api, { errorMessage } from "../services/api";
import Brand from "../components/Brand";

export default function Register() {
    const navigate = useNavigate();
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);
    const [form, setForm] = useState({ name: "", email: "", phone: "", password: "", role: "landlord" });
    const change = e => setForm({ ...form, [e.target.name]: e.target.value });

    async function submit(event) {
        event.preventDefault();
        setError("");
        setBusy(true);
        try {
            await api.post("/auth/register", form);
            navigate("/login", { state: { registered: true } });
        } catch (error) {
            setError(errorMessage(error, "Could not create an account."));
        } finally {
            setBusy(false);
        }
    }

    return <main className="auth-page">
        <Brand />
        <form className="auth-card" onSubmit={submit}>
            <h1>Create an account</h1>
            {error && <p role="alert" className="error">{error}</p>}
            <label>Full name<input name="name" autoComplete="name" maxLength={100}
                value={form.name} onChange={change} required /></label>
            <label>Email address<input name="email" type="email" autoComplete="email"
                value={form.email} onChange={change} required /></label>
            <label><span>Phone number <small>(optional)</small></span><input name="phone" type="tel" autoComplete="tel"
                maxLength={30} value={form.phone} onChange={change} /></label>
            <label>Password<input name="password" type="password" autoComplete="new-password"
                value={form.password} onChange={change} minLength={6} maxLength={72} required /></label>
            <div className="form-field"><label htmlFor="account-role">Account role</label>
            <select id="account-role" name="role" value={form.role} onChange={change}>
                <option value="landlord">Landlord</option><option value="tenant">Tenant</option>
            </select></div>
            <button disabled={busy}>{busy ? "Creating account…" : "Create account"}</button>
            <p>Already registered? <Link to="/login">Sign in</Link></p>
        </form>
    </main>;
}
