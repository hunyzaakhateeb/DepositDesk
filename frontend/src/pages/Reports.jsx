import { useState } from "react";
import { Download } from "lucide-react";
import useTenancySelection from "../services/useTenancySelection";
import TenancySelect from "../components/TenancySelect";
import useResource from "../services/useResource";
import ResourceState from "../components/ResourceState";
import RefundSummary from "../components/RefundSummary";
import DeductionTable from "../components/DeductionTable";
import ConditionComparison from "../components/ConditionComparison";
import StatusBadge from "../components/StatusBadge";
import { formatDate } from "../utils/format";

function ReportPreview({ tenancyId }) {
    const resource = useResource(`/tenants/${tenancyId}/report`);
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState(null);
    const { tenancy, landlord, tenant, deposit, inspections } = resource.data ?? {};

    async function download() {
        setBusy(true);
        setMessage(null);
        try {
            const { generateReport } = await import("../utils/generateReport");
            const missing = await generateReport(resource.data);
            setMessage({ success: true, text: missing ? `PDF downloaded. ${missing} photo(s) were unavailable.` : "PDF downloaded." });
        } catch {
            setMessage({ text: "Could not generate the PDF. Try again." });
        } finally {
            setBusy(false);
        }
    }

    return <>
        <ResourceState resource={resource} label="Loading settlement…" />
        {message && <p role={message.success ? "status" : "alert"}
            className={message.success ? "notice success" : "notice error"}>{message.text}</p>}
        {tenancy && <>
            <section className="panel">
                <div className="section-heading">
                    <div><h2>{tenancy.property.name}</h2><p>{tenancy.property.address}</p></div>
                    <button onClick={download} disabled={busy}><Download size={17} />{busy ? "Generating PDF…" : "Download PDF"}</button>
                </div>
                <StatusBadge status={tenancy.status === "Completed" && deposit?.refundStatus === "Refunded" ? "Completed" : "Provisional"} />
                <dl className="facts">
                    <div><dt>Landlord</dt><dd>{landlord?.name || "—"}</dd><dd>{landlord?.email}</dd></div>
                    <div><dt>Tenant</dt><dd>{tenant?.name || "—"}</dd><dd>{tenant?.email}</dd></div>
                    <div><dt>Tenancy</dt><dd>{tenancy.status}</dd><dd>{formatDate(tenancy.startDate, true)} – {formatDate(tenancy.endDate, true)}</dd></div>
                    {deposit && <div><dt>Refund record</dt><dd>{deposit.paymentReference || (deposit.refundAmount === 0 ? "No payment required" : "Awaiting payment reference")}</dd>
                        {deposit.refundDate && <dd>{formatDate(deposit.refundDate)}</dd>}</div>}
                </dl>
                <div className="actions">{["Move-in", "Move-out"].map(type => (
                    <span key={type} className="inline">{type} <StatusBadge status={inspections.find(item => item.type === type)?.status ?? "Not recorded"} /></span>
                ))}</div>
            </section>
            {deposit ? <>
                <RefundSummary deposit={deposit} />
                <DeductionTable deposit={deposit} tenancyId={tenancyId} />
            </> : <p className="notice">No deposit has been recorded.</p>}
            <ConditionComparison records={inspections} tenancyId={tenancyId} />
        </>}
    </>;
}

export default function Reports() {
    const [tenancyId, select] = useTenancySelection();
    return <>
        <header className="page-heading"><h1>Handover reports</h1>
            <p>Preview a tenancy settlement and download its inspection and payment record.</p></header>
        <TenancySelect value={tenancyId} onChange={select} />
        {tenancyId && <ReportPreview key={tenancyId} tenancyId={tenancyId} />}
    </>;
}
