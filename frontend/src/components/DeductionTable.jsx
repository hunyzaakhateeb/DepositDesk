import StatusBadge from "./StatusBadge";
import ProtectedImage from "./ProtectedImage";
import ReviewActions from "./ReviewActions";
import { money } from "../utils/format";

export default function DeductionTable({ deposit, tenancyId, role, onReview, onRemove, busy }) {
    const editable = deposit.refundStatus === "Pending" && Boolean(onReview || onRemove);
    return <section className="panel">
        <h2>Deduction breakdown</h2>
        {!deposit.deductions.length ? <p>No deductions recorded.</p> : (
            <div className="table-wrapper">
                <table>
                    <thead><tr><th>Reason and evidence</th><th>Amount</th><th>Status</th>
                        {editable && <th>Actions</th>}</tr></thead>
                    <tbody>{deposit.deductions.map(item => (
                        <tr key={item._id}>
                            <td>{item.reason}
                                {item.reviewNote && <p className="muted">Dispute · {item.reviewNote}</p>}
                                {Boolean(item.evidence?.length) && <div className="photo-grid">
                                    {item.evidence.map(photo => <ProtectedImage key={photo}
                                        tenancyId={tenancyId} filename={photo} alt="Deduction evidence" />)}
                                </div>}
                            </td>
                            <td className="amount">{money(item.amount)}</td>
                            <td><StatusBadge status={item.status} /></td>
                            {editable && <td>{item.status !== "Accepted" && (role === "tenant"
                                ? <ReviewActions busy={busy} acceptStatus="Accepted" acceptLabel="Accept deduction"
                                    canDispute={item.status === "Pending"}
                                    onReview={(status, note) => onReview(item._id, status, note)} />
                                : <button className="secondary danger" disabled={busy} onClick={() => onRemove(item._id)}>
                                    {item.status === "Disputed" ? "Withdraw deduction" : "Remove deduction"}
                                </button>)}</td>}
                        </tr>
                    ))}</tbody>
                </table>
            </div>
        )}
    </section>;
}
