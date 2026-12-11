import { useState } from "react";

export default function ReviewActions({ acceptLabel, acceptStatus, onReview, canDispute, busy }) {
    const [disputing, setDisputing] = useState(false);
    const [note, setNote] = useState("");

    if (disputing) return <form className="review-form" onSubmit={event => {
        event.preventDefault();
        if (note.trim()) onReview("Disputed", note);
    }}>
        <label>Reason for dispute
            <textarea value={note} onChange={e => setNote(e.target.value)} required maxLength={1000} />
        </label>
        <div className="actions">
            <button disabled={busy || !note.trim()}>Submit dispute</button>
            <button type="button" className="secondary" onClick={() => setDisputing(false)}>Cancel</button>
        </div>
    </form>;

    return <div className="actions">
        <button disabled={busy} onClick={() => {
            if (window.confirm(`${acceptLabel}? This decision is final.`)) onReview(acceptStatus);
        }}>{acceptLabel}</button>
        {canDispute && <button disabled={busy} className="secondary"
            onClick={() => setDisputing(true)}>Dispute</button>}
    </div>;
}
