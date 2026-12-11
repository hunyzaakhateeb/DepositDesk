import { useState } from "react";
import ImageUpload from "./ImageUpload";
import api, { errorMessage } from "../services/api";

export default function InspectionForm({ tenancyId, type, onSaved, room }) {
    const [roomName, setRoomName] = useState(room?.roomName ?? "");
    const [condition, setCondition] = useState(room?.condition ?? "Good");
    const [description, setDescription] = useState(room?.description ?? "");
    const [photos, setPhotos] = useState([]);
    const [uploadKey, setUploadKey] = useState(0);
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);

    async function submit(event) {
        event.preventDefault();
        setBusy(true);
        setError("");
        const data = new FormData();
        for (const [key, value] of Object.entries({ type, roomName, condition, description })) data.append(key, value);
        photos.forEach(photo => data.append("photos", photo));

        try {
            await api.post(`/inspections/${tenancyId}`, data);
            setRoomName("");
            setDescription("");
            setCondition("Good");
            setPhotos([]);
            setUploadKey(key => key + 1);
            onSaved();
        } catch (error) {
            setError(errorMessage(error, "Unable to save this room."));
        } finally {
            setBusy(false);
        }
    }

    return <form className="panel" onSubmit={submit}>
        <h2>{room ? "Edit room condition" : "Add room condition"}</h2>
        {error && <p role="alert" className="error">{error}</p>}
        <div className="form-grid">
            <label>Room name<input value={roomName} onChange={e => setRoomName(e.target.value)}
                required readOnly={Boolean(room)} maxLength={120} /></label>
            <div className="form-field"><label htmlFor="room-condition">Condition</label>
                <select id="room-condition" value={condition} onChange={e => setCondition(e.target.value)}>
                {["Excellent", "Good", "Fair", "Damaged"].map(value => <option key={value}>{value}</option>)}
            </select></div>
            <label className="full-span">Condition notes<textarea
                value={description} onChange={e => setDescription(e.target.value)} maxLength={2000} /></label>
        </div>
        <ImageUpload key={uploadKey} files={photos} onChange={setPhotos} />
        {room?.photos.length > 0 && <p className="muted">New photos replace this room’s current photos.</p>}
        <div className="actions"><button disabled={busy || !roomName.trim()}>{busy ? "Saving…" : "Save room"}</button></div>
    </form>;
}
