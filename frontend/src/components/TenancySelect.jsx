import useResource from "../services/useResource";
import ResourceState from "./ResourceState";

export default function TenancySelect({ value, onChange }) {
    const resource = useResource("/tenants");
    const tenancies = resource.data ?? [];

    return (
        <div className="panel tenancy-picker">
            <ResourceState resource={resource} label="Loading tenancies…" />
            {resource.data && !tenancies.length && <p>No tenancies are available for this account.</p>}
            {Boolean(tenancies.length) && (
                <div className="form-field"><label htmlFor="rental-tenancy">Tenancy</label>
                    <select id="rental-tenancy" value={value} onChange={e => onChange(e.target.value)}>
                        <option value="">Select a rental</option>
                        {tenancies.map(t => (
                            <option key={t._id} value={t._id}>
                                {t.property?.name} · {t.tenant?.name} · {t.status}
                            </option>
                        ))}
                    </select>
                </div>
            )}
        </div>
    );
}
