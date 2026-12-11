import StatCard from "./StatCard";
import StatusBadge from "./StatusBadge";
import { money } from "../utils/format";

export default function RefundSummary({ deposit }) {
    return <section className="panel">
        <div className="section-heading"><h2>Deposit summary</h2><StatusBadge status={deposit.refundStatus} /></div>
        <div className="stats-grid">
            <StatCard title="Original deposit" value={money(deposit.amount)} />
            <StatCard title="Accepted deductions" value={money(deposit.totalDeductions)} />
            <StatCard title="Refundable amount" value={money(deposit.refundAmount)} />
        </div>
    </section>;
}
