import { ArrowLeft, Building2 } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import useResource from "../services/useResource";
import ResourceState from "../components/ResourceState";
import StatusBadge from "../components/StatusBadge";
import { formatDate, money } from "../utils/format";

export default function PropertyDetails() {
    const { id } = useParams();
    const resource = useResource(`/properties/${id}`);
    const { property, tenancies, inspections } = resource.data ?? {};

    return <>
        <Link to="/properties" className="back-link"><ArrowLeft size={16} /> All properties</Link>
        <ResourceState resource={resource} label="Loading property…" />
        {property && <>
            <header className="page-heading"><h1>{property.name}</h1><p>{property.address}</p></header>
            <section className="panel">
                <div className="section-heading"><h2><Building2 size={19} /> Property information</h2>
                    <StatusBadge status={property.status} /></div>
                <dl className="facts">
                    <div><dt>Property type</dt><dd>{property.type}</dd></div>
                    <div><dt>Bedrooms</dt><dd>{property.bedrooms ?? "—"}</dd></div>
                    <div><dt>Monthly rent</dt><dd>{money(property.monthlyRent)}</dd></div>
                </dl>
                {property.description && <p>{property.description}</p>}
            </section>
            <section className="panel">
                <h2>Tenancy history</h2>
                {!tenancies.length && <p>There are no tenancy records for this property yet.</p>}
                {tenancies.map(tenancy => (
                    <article className="record" key={tenancy._id}>
                        <div className="section-heading">
                            <h3>{tenancy.tenant?.name ?? "Tenant"}</h3>
                            <StatusBadge status={tenancy.status} />
                        </div>
                        <p>{tenancy.tenant?.email} {tenancy.tenant?.phone && `· ${tenancy.tenant.phone}`}</p>
                        <p>{formatDate(tenancy.startDate, true)} – {tenancy.endDate ? formatDate(tenancy.endDate, true) : "Open-ended"}</p>
                        <div className="actions">
                            {inspections.filter(item => item.tenancy === tenancy._id).map(item => (
                                <Link key={item._id} className="button secondary"
                                    to={`/${item.type.toLowerCase()}?tenancy=${tenancy._id}`}>
                                    {item.type} · {item.status} · {item.rooms.length} {item.rooms.length === 1 ? "room" : "rooms"}
                                </Link>
                            ))}
                            <Link className="button secondary" to={`/reports?tenancy=${tenancy._id}`}>Handover report</Link>
                        </div>
                    </article>
                ))}
            </section>
        </>}
    </>;
}
