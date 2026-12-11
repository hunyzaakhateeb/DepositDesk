import { useRef, useState } from "react";
import api, { errorMessage } from "../services/api";
import useResource from "../services/useResource";
import PropertyCard from "../components/PropertyCard";
import ResourceState from "../components/ResourceState";
import useAuth from "../context/useAuth";

const initial = { name: "", address: "", type: "Apartment", bedrooms: 1, monthlyRent: "", description: "" };

export default function Properties() {
    const { user } = useAuth();
    const resource = useResource("/properties");
    const [form, setForm] = useState(initial);
    const [editing, setEditing] = useState(null);
    const [message, setMessage] = useState(null);
    const [busy, setBusy] = useState(false);
    const titleInput = useRef(null);
    const landlord = user.role === "landlord";

    function reset() {
        setForm(initial);
        setEditing(null);
    }

    async function mutate(request, text) {
        setBusy(true);
        setMessage(null);
        try {
            await request();
            reset();
            setMessage({ text, success: true });
            resource.reload();
        } catch (error) {
            setMessage({ text: errorMessage(error, "Could not update the property.") });
        } finally {
            setBusy(false);
        }
    }

    function submit(event) {
        event.preventDefault();
        if (editing) return mutate(() => api.put(`/properties/${editing}`, form), "Property updated.");
        return mutate(() => api.post("/properties", form), "Property added.");
    }

    function edit(property) {
        setEditing(property._id);
        setForm({ ...initial, ...property, bedrooms: property.bedrooms ?? 0, description: property.description ?? "" });
        setMessage(null);
        titleInput.current?.focus();
    }

    function remove(id) {
        if (window.confirm("Delete this property?")) mutate(() => api.delete(`/properties/${id}`), "Property deleted.");
    }
    const change = e => setForm({ ...form, [e.target.name]: e.target.value });

    return <>
        <header className="page-heading"><h1>{landlord ? "Properties" : "My rentals"}</h1>
            <p>{landlord ? "Manage your portfolio and view tenancy and inspection history."
                : "View the properties associated with your tenancies."}</p></header>
        {message && <p role={message.success ? "status" : "alert"}
            className={message.success ? "notice success" : "notice error"}>{message.text}</p>}
        {landlord && <form className="panel" onSubmit={submit}>
            <h2>{editing ? "Edit property" : "Add a property"}</h2>
            <div className="form-grid">
                <label>Property name<input ref={titleInput} name="name" maxLength={120}
                    value={form.name} onChange={change} required /></label>
                <label>Address<input name="address" maxLength={500} value={form.address} onChange={change} required /></label>
                <div className="form-field"><label htmlFor="property-type">Property type</label>
                <select id="property-type" name="type" value={form.type} onChange={change}>
                    {["Apartment", "House", "Villa", "Other"].map(type => <option key={type}>{type}</option>)}
                </select></div>
                <label>Bedrooms<input name="bedrooms" type="number" min="0" step="1"
                    value={form.bedrooms} onChange={change} required /></label>
                <label>Monthly rent (INR)<input name="monthlyRent" type="number" min="0" step="0.01"
                    value={form.monthlyRent} onChange={change} required /></label>
                <label>Description<input name="description" maxLength={2000}
                    value={form.description} onChange={change} /></label>
            </div>
            <div className="actions"><button disabled={busy || !form.name.trim() || !form.address.trim()}>
                {busy ? "Saving…" : editing ? "Save changes" : "Add property"}</button>
                {editing && <button type="button" className="secondary" onClick={reset}>Cancel</button>}</div>
        </form>}
        <ResourceState resource={resource} label="Loading properties…" />
        {resource.data?.length === 0 && <p className="notice">{landlord ? "Add your first property to get started." : "No rentals are assigned to you yet."}</p>}
        {Boolean(resource.data?.length) && <div className="property-grid">{resource.data.map(property => (
            <PropertyCard key={property._id} property={property} busy={busy}
                onEdit={landlord ? edit : null} onDelete={landlord ? remove : null} />
        ))}</div>}
    </>;
}
