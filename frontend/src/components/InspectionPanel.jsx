import { useState } from "react";
import { Link } from "react-router-dom";
import useTenancySelection from "../services/useTenancySelection";
import TenancySelect from "./TenancySelect";
import InspectionForm from "./InspectionForm";
import ConditionComparison from "./ConditionComparison";
import ProtectedImage from "./ProtectedImage";
import StatusBadge from "./StatusBadge";
import ResourceState from "./ResourceState";
import ReviewActions from "./ReviewActions";
import useAuth from "../context/useAuth";
import api, { errorMessage } from "../services/api";
import useResource from "../services/useResource";

function InspectionDetails({ tenancyId, type }) {
    const { user } = useAuth();
    const resource = useResource(`/tenants/${tenancyId}/report`);
    const [room, setRoom] = useState(null);
    const [message, setMessage] = useState(null);
    const [busy, setBusy] = useState(false);

    async function review(id, status, note) {
        setBusy(true);
        setMessage(null);
        try {
            await api.patch(`/inspections/${tenancyId}/${id}/review`, { status, note });
            setMessage({ text: `Inspection ${status.toLowerCase()}.`, success: true });
            resource.reload();
        } catch (error) {
            setMessage({ text: errorMessage(error, "Could not save the review.") });
        } finally {
            setBusy(false);
        }
    }

    const { inspections = [], tenancy, deposit } = resource.data ?? {};
    const inspection = inspections.find(record => record.type === type);
    const active = tenancy?.status === "Active";
    const eligible = active && deposit && (type === "Move-in" ||
        inspections.some(record => record.type === "Move-in" && record.status === "Approved"));
    const isCreator = inspection?.createdBy === user.id;
    const canEdit = eligible && (!inspection || (isCreator && inspection.status !== "Approved"));

    return <>
        <ResourceState resource={resource} label="Loading inspection…" />
        {message && <p role={message.success ? "status" : "alert"}
            className={message.success ? "notice success" : "notice error"}>{message.text}</p>}
        {resource.data && <>
            {active && !eligible && <p className="notice">{deposit
                ? <>Approve the <Link to={`/move-in?tenancy=${tenancyId}`}>move-in inspection</Link> before recording the move-out.</>
                : "A recorded security deposit is required before starting an inspection."}</p>}
            {inspection && <section className="panel">
                <div className="section-heading"><h2>Recorded conditions</h2><StatusBadge status={inspection.status} /></div>
                {inspection.reviewNote && <p className="notice">Dispute reason · {inspection.reviewNote}</p>}
                {inspection.rooms.map(item => (
                    <article className="record" key={item._id}>
                        <div className="section-heading"><h3>{item.roomName}</h3>
                            {canEdit && <button className="secondary" onClick={() => setRoom(item)}>Edit room</button>}
                        </div>
                        <strong>{item.condition}</strong>
                        {item.description && <p>{item.description}</p>}
                        <div className="photo-grid">{item.photos.map(photo => <ProtectedImage key={photo}
                            tenancyId={tenancyId} filename={photo} alt={`${item.roomName} condition`} />)}</div>
                    </article>
                ))}
                {active && !isCreator && inspection.status === "Pending" && <ReviewActions
                    acceptLabel="Approve inspection" acceptStatus="Approved" canDispute busy={busy}
                    onReview={(status, note) => review(inspection._id, status, note)} />}
                {active && isCreator && inspection.status === "Pending" && <p className="muted">Waiting for the other party to review.</p>}
                {active && isCreator && inspection.status === "Disputed" && <p className="muted">Save a room correction to reopen the inspection for review.</p>}
            </section>}
            {canEdit && <>
                {room && <button className="secondary" onClick={() => setRoom(null)}>Cancel room edit</button>}
                <InspectionForm key={room?._id ?? "new"} tenancyId={tenancyId} type={type} room={room}
                    onSaved={() => {
                        setRoom(null);
                        setMessage({ text: "Room condition saved.", success: true });
                        resource.reload();
                    }} />
            </>}
            {type === "Move-out" && <ConditionComparison records={inspections} tenancyId={tenancyId} />}
        </>}
    </>;
}

export default function InspectionPanel({ type }) {
    const [tenancyId, select] = useTenancySelection();
    return <>
        <header className="page-heading"><h1>{type} inspection</h1>
            <p>Record room conditions and share photographic evidence for review.</p></header>
        <TenancySelect value={tenancyId} onChange={select} />
        {tenancyId && <InspectionDetails key={tenancyId + type} tenancyId={tenancyId} type={type} />}
    </>;
}
