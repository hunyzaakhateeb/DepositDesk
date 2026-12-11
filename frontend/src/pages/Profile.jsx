import { useState } from "react";
import useAuth from "../context/useAuth";
import api, { errorMessage } from "../services/api";
import useResource from "../services/useResource";
import ResourceState from "../components/ResourceState";
import { formatDate } from "../utils/format";

function ProfileForm({ profile }) {
    const { updateUser } = useAuth();
    const [name, setName] = useState(profile.name);
    const [phone, setPhone] = useState(profile.phone ?? "");
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState(null);

    async function submit(event) {
        event.preventDefault();
        setBusy(true);
        setMessage(null);
        try {
            const { data } = await api.patch("/auth/profile", { name, phone });
            updateUser(data);
            setName(data.name);
            setPhone(data.phone ?? "");
            setMessage({ text: "Profile saved.", success: true });
        } catch (error) {
            setMessage({ text: errorMessage(error, "Could not save your profile.") });
        } finally {
            setBusy(false);
        }
    }

    return (
        <form className="panel narrow" onSubmit={submit}>
            <h2>Personal information</h2>
            <div className="form-grid">
                <label>Full name<input autoComplete="name" required maxLength={100}
                    value={name} onChange={e => setName(e.target.value)} /></label>
                <label>Phone number<input type="tel" autoComplete="tel" maxLength={30}
                    value={phone} onChange={e => setPhone(e.target.value)} /></label>
            </div>
            <dl className="facts">
                <div><dt>Email address</dt><dd>{profile.email}</dd></div>
                <div><dt>Account role</dt><dd className="capitalize">{profile.role}</dd></div>
                <div><dt>Registered</dt><dd>{formatDate(profile.createdAt)}</dd></div>
            </dl>
            <button disabled={busy}>{busy ? "Saving…" : "Save changes"}</button>
            {message && <p role={message.success ? "status" : "alert"}
                className={message.success ? "success" : "error"}>{message.text}</p>}
        </form>
    );
}

export default function Profile() {
    const resource = useResource("/auth/profile");
    return <>
        <header className="page-heading"><h1>Profile</h1><p>Manage your account and contact information.</p></header>
        <ResourceState resource={resource} />
        {resource.data && <ProfileForm profile={resource.data} />}
    </>;
}
