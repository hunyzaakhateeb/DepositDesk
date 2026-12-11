import { useState } from "react";
import { Link } from "react-router-dom";
import api, { errorMessage } from "../services/api";
import useResource from "../services/useResource";
import ResourceState from "../components/ResourceState";
import StatusBadge from "../components/StatusBadge";
import useAuth from "../context/useAuth";
import { formatDate } from "../utils/format";

const initial = { propertyId: "", email: "", startDate: "", endDate: "", amount: "" };

function AssignmentForm({ onAssigned }) {
    const properties = useResource("/properties");
    const [form, setForm] = useState(initial);
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState(null);
    const available = properties.data?.filter(property => property.status === "Available");

    async function submit(event) {
        event.preventDefault();
        setBusy(true);
        setMessage(null);
        try {
            await api.post("/tenants", form);
            setForm(initial);
            setMessage({ text: "Tenant assigned and security deposit recorded.", success: true });
            onAssigned();
            properties.reload();
        } catch (error) {
            setMessage({ text: errorMessage(error, "Could not assign the tenant.") });
        } finally {
            setBusy(false);
        }
    }

    const change = e => setForm({ ...form, [e.target.name]: e.target.value });
    return <section className="panel">
        <h2>Assign a tenant</h2>
        <ResourceState resource={properties} label="Loading available properties…" />
        {message && <p role={message.success ? "status" : "alert"}
            className={message.success ? "success" : "error"}>{message.text}</p>}
        {available?.length ? <form onSubmit={submit}>
            <div className="form-grid">
                <div className="form-field"><label htmlFor="assignment-property">Available property</label>
                <select id="assignment-property" name="propertyId" value={form.propertyId} onChange={change} required>
                    <option value="">Select property</option>
                    {available.map(property => <option key={property._id} value={property._id}>{property.name}</option>)}
                </select></div>
                <label>Registered tenant email<input name="email" type="email" autoComplete="off"
                    value={form.email} onChange={change} required /></label>
                <label>Start date<input name="startDate" type="date" value={form.startDate} onChange={change} required /></label>
                <label><span>End date <small>(optional)</small></span><input name="endDate" type="date" min={form.startDate}
                    value={form.endDate} onChange={change} /></label>
                <label>Security deposit (INR)<input name="amount" type="number" min="0" step="0.01"
                    value={form.amount} onChange={change} required /></label>
            </div>
            <div className="actions"><button disabled={busy}>{busy ? "Assigning…" : "Assign tenant"}</button></div>
        </form> : available && <p>There are no available properties. <Link to="/properties">View properties</Link></p>}
    </section>;
}

export default function Tenants() {
    const { user } = useAuth();
    const resource = useResource("/tenants");
    const landlord = user.role === "landlord";

    return <>
        <header className="page-heading"><h1>{landlord ? "Tenancy management" : "My tenancies"}</h1>
            <p>{landlord ? "Assign registered tenants and record their original security deposits."
                : "View your rental dates and continue to the inspection or settlement."}</p></header>
        {landlord && <AssignmentForm onAssigned={resource.reload} />}
        <ResourceState resource={resource} label="Loading tenancies…" />
        {resource.data?.length === 0 && <p className="notice">No tenancy records yet.</p>}
        {Boolean(resource.data?.length) && <section className="panel">
            <h2>Tenancy records</h2>
            <div className="table-wrapper"><table>
                <thead><tr><th>Property</th>{landlord && <th>Tenant</th>}<th>Dates</th><th>Status</th><th>Handover</th></tr></thead>
                <tbody>{resource.data.map(tenancy => <tr key={tenancy._id}>
                    <td><Link to={`/properties/${tenancy.property._id}`}>{tenancy.property.name}</Link></td>
                    {landlord && <td>{tenancy.tenant?.name}<small className="block">{tenancy.tenant?.email}</small></td>}
                    <td>{formatDate(tenancy.startDate, true)}<small className="block">to {tenancy.endDate ? formatDate(tenancy.endDate, true) : "open-ended"}</small></td>
                    <td><StatusBadge status={tenancy.status} /></td>
                    <td><Link to={tenancy.status === "Active" ? `/move-in?tenancy=${tenancy._id}` : `/reports?tenancy=${tenancy._id}`}>
                        {tenancy.status === "Active" ? "View inspection" : "View report"}</Link></td>
                </tr>)}</tbody>
            </table></div>
        </section>}
    </>;
}
