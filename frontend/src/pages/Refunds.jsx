import { useState } from "react";
import { Link } from "react-router-dom";
import useTenancySelection from "../services/useTenancySelection";
import TenancySelect from "../components/TenancySelect";
import RefundSummary from "../components/RefundSummary";
import ResourceState from "../components/ResourceState";
import useAuth from "../context/useAuth";
import api, { errorMessage } from "../services/api";
import useResource from "../services/useResource";
import { formatDate } from "../utils/format";

const stages = ["Pending", "Processing", "Refunded"];

function RefundDetails({ tenancyId }) {
    const { user } = useAuth();
    const path = `/deposits/${tenancyId}`;
    const resource = useResource(path);
    const [reference, setReference] = useState("");
    const [message, setMessage] = useState(null);
    const [busy, setBusy] = useState(false);
    const deposit = resource.data;

    async function update(status) {
        setBusy(true);
        setMessage(null);
        try {
            await api.patch(`${path}/refund`, {
                status, paymentReference: deposit.paymentReference || reference
            });
            setMessage({ text: status === "Refunded" ? "Refund recorded and tenancy completed." : "Refund marked as processing.", success: true });
            resource.reload();
        } catch (error) {
            setMessage({ text: errorMessage(error, "Could not update the refund.") });
            resource.reload();
        } finally {
            setBusy(false);
        }
    }

    const unsettled = deposit?.deductions.some(item => item.status !== "Accepted");
    return <>
        <ResourceState resource={resource} label="Loading refund…" />
        {message && <p role={message.success ? "status" : "alert"}
            className={message.success ? "notice success" : "notice error"}>{message.text}</p>}
        {deposit && <>
            <RefundSummary deposit={deposit} />
            <section className="panel">
                <h2>Refund progress</h2>
                <ol className="refund-progress">{stages.map((status, index) => <li key={status}
                    aria-current={status === deposit.refundStatus ? "step" : undefined}
                    className={index <= stages.indexOf(deposit.refundStatus) ? "stage completed" : "stage"}>{status}</li>)}</ol>
                {deposit.refundStatus === "Pending" && <>
                    {!deposit.inspectionsApproved && <p>Both inspections must be approved before processing a refund.</p>}
                    {unsettled && <p>Resolve all <Link to={`/deposits?tenancy=${tenancyId}`}>pending or disputed deductions</Link> first.</p>}
                    {user.role === "landlord" && <button disabled={busy || unsettled || !deposit.inspectionsApproved}
                        onClick={() => update("Processing")}>Start processing</button>}
                </>}
                {deposit.refundStatus === "Processing" && user.role === "landlord" && <form className="narrow"
                    onSubmit={e => {
                        e.preventDefault();
                        const confirmation = deposit.refundAmount === 0
                            ? "Complete this tenancy with a zero refund?"
                            : "Record this external payment and complete the tenancy?";
                        if (window.confirm(confirmation)) update("Refunded");
                    }}>
                    {deposit.refundAmount === 0 ? <p>The refundable balance is zero. You can record the settlement without a payment.</p>
                        : <><p>Enter the reference for the payment made outside DepositDesk.</p>
                            <label>Payment reference<input required maxLength={160}
                                value={deposit.paymentReference || reference} readOnly={Boolean(deposit.paymentReference)}
                                onChange={e => setReference(e.target.value)} /></label></>}
                    <div className="actions"><button disabled={busy ||
                        (deposit.refundAmount > 0 && !(deposit.paymentReference || reference.trim()))}>
                        {busy ? "Saving…" : "Record refund completion"}</button></div>
                </form>}
                {deposit.refundStatus === "Refunded" && <>
                    <dl className="facts">
                        <div><dt>Payment reference</dt><dd>{deposit.paymentReference || (deposit.refundAmount === 0 ? "No payment required" : "—")}</dd></div>
                        <div><dt>Refund date</dt><dd>{formatDate(deposit.refundDate)}</dd></div>
                    </dl>
                    <Link className="button secondary" to={`/reports?tenancy=${tenancyId}`}>View handover report</Link>
                </>}
            </section>
        </>}
    </>;
}

export default function Refunds() {
    const [id, select] = useTenancySelection();
    return <>
        <header className="page-heading"><h1>Refund tracking</h1>
            <p>Track the settlement and record externally completed payments.</p></header>
        <TenancySelect value={id} onChange={select} />
        {id && <RefundDetails key={id} tenancyId={id} />}
    </>;
}
