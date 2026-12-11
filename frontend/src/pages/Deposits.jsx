import { useState } from "react";
import { Link } from "react-router-dom";
import useTenancySelection from "../services/useTenancySelection";
import TenancySelect from "../components/TenancySelect";
import RefundSummary from "../components/RefundSummary";
import DeductionTable from "../components/DeductionTable";
import ResourceState from "../components/ResourceState";
import ImageUpload from "../components/ImageUpload";
import useAuth from "../context/useAuth";
import api, { errorMessage } from "../services/api";
import useResource from "../services/useResource";

function DepositDetails({ tenancyId }) {
    const { user } = useAuth();
    const path = `/deposits/${tenancyId}`;
    const resource = useResource(path);
    const [reason, setReason] = useState("");
    const [amount, setAmount] = useState("");
    const [photos, setPhotos] = useState([]);
    const [message, setMessage] = useState(null);
    const [busy, setBusy] = useState(false);
    const deposit = resource.data;

    async function mutate(request, text, reset) {
        setBusy(true);
        setMessage(null);
        try {
            await request();
            reset?.();
            setMessage({ text, success: true });
            resource.reload();
        } catch (error) {
            setMessage({ text: errorMessage(error, "Could not update the deposit.") });
        } finally {
            setBusy(false);
        }
    }

    function add(event) {
        event.preventDefault();
        const body = new FormData();
        body.append("reason", reason);
        body.append("amount", amount);
        photos.forEach(photo => body.append("photos", photo));
        return mutate(() => api.post(`${path}/deductions`, body), "Deduction proposed.", () => {
            setReason("");
            setAmount("");
            setPhotos([]);
        });
    }

    const review = (id, status, note) => mutate(
        () => api.patch(`${path}/deductions/${id}`, { status, note }),
        `Deduction ${status.toLowerCase()}.`
    );
    const remove = id => {
        if (window.confirm("Withdraw this deduction from the settlement?")) {
            mutate(() => api.delete(`${path}/deductions/${id}`), "Deduction withdrawn.");
        }
    };

    return <>
        <ResourceState resource={resource} label="Loading deposit…" />
        {message && <p role={message.success ? "status" : "alert"}
            className={message.success ? "notice success" : "notice error"}>{message.text}</p>}
        {deposit && <>
            <RefundSummary deposit={deposit} />
            {user.role === "landlord" && deposit.refundStatus === "Pending" && (deposit.inspectionsApproved
                ? <form className="panel" onSubmit={add}>
                    <h2>Propose a deduction</h2>
                    <div className="form-grid">
                        <label>Reason<input required maxLength={1000}
                            value={reason} onChange={e => setReason(e.target.value)} /></label>
                        <label>Amount (INR)<input required type="number" min="0.01" step="0.01"
                            max={deposit.amount} value={amount} onChange={e => setAmount(e.target.value)} /></label>
                    </div>
                    <ImageUpload files={photos} onChange={setPhotos} />
                    <button disabled={busy || !reason.trim()}>{busy ? "Saving…" : "Propose deduction"}</button>
                </form>
                : <p className="notice">Approve both inspections before proposing deductions.{" "}
                    <Link to={`/move-out?tenancy=${tenancyId}`}>View inspections</Link></p>)}
            <DeductionTable deposit={deposit} tenancyId={tenancyId} role={user.role}
                onReview={review} onRemove={remove} busy={busy} />
        </>}
    </>;
}

export default function Deposits() {
    const [id, select] = useTenancySelection();
    return <>
        <header className="page-heading"><h1>Security deposits</h1>
            <p>Review the recorded deposit, proposed deductions and refundable balance.</p></header>
        <TenancySelect value={id} onChange={select} />
        {id && <DepositDetails key={id} tenancyId={id} />}
    </>;
}
