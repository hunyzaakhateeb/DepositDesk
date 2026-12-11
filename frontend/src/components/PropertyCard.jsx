import { ArrowUpRight, Building2, MapPin } from "lucide-react";
import { Link } from "react-router-dom";
import StatusBadge from "./StatusBadge";
import { money } from "../utils/format";

export default function PropertyCard({ property, onEdit, onDelete, busy }) {
    return (
        <article className="property-card">
            <div className="section-heading">
                <span className="icon-tile"><Building2 size={23} /></span>
                <StatusBadge status={property.status} />
            </div>
            <h2>{property.name}</h2>
            <p className="inline"><MapPin size={15} /> {property.address}</p>
            <p>{property.type} {property.bedrooms != null && `· ${property.bedrooms} bedrooms`}</p>
            <p className="rent"><strong>{money(property.monthlyRent)}</strong> / month</p>
            <div className="actions">
                <Link className="button secondary" to={`/properties/${property._id}`}>
                    View details <ArrowUpRight size={15} />
                </Link>
                {onEdit && <button className="quiet" disabled={busy} onClick={() => onEdit(property)}>Edit</button>}
                {onDelete && <button className="quiet danger" disabled={busy}
                    onClick={() => onDelete(property._id)}>Delete</button>}
            </div>
        </article>
    );
}
