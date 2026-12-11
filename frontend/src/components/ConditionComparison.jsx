import ProtectedImage from "./ProtectedImage";
import { comparisonRows } from "../utils/format";

export default function ConditionComparison({ records, tenancyId }) {
    if (!records.some(r => r.type === "Move-in") || !records.some(r => r.type === "Move-out")) {
        return <section className="panel"><h2>Condition comparison</h2><p>Record both inspections to compare room conditions.</p></section>;
    }

    return <section className="panel">
        <h2>Condition comparison</h2>
        {comparisonRows(records).map(({ key, name, before, after }) => (
            <div key={key} className="record">
                <div className="section-heading">
                    <h3>{name}</h3>
                    <span className="muted">{before && after
                        ? before.condition === after.condition ? "Same condition rating" : "Condition rating changed"
                        : "One inspection is missing this room"}</span>
                </div>
                <div className="comparison-grid">
                    {[["Move-in", before], ["Move-out", after]].map(([type, room]) => (
                        <div key={type}>
                            <h4>{type}</h4>
                            <strong>{room?.condition || "Not recorded"}</strong>
                            {room?.description && <p>{room.description}</p>}
                            <div className="photo-grid">
                                {room?.photos.map(photo => <ProtectedImage key={photo}
                                    tenancyId={tenancyId} filename={photo} />)}
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        ))}
    </section>;
}
