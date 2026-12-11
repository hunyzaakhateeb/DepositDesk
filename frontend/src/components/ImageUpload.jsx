import { useEffect, useState } from "react";
import EvidenceImage from "./EvidenceImage";

const types = ["image/jpeg", "image/png", "image/webp"];

function FilePreview({ file }) {
    const [src, setSrc] = useState("");
    useEffect(() => {
        const reader = new FileReader();
        reader.onload = () => setSrc(reader.result);
        reader.readAsDataURL(file);
        return () => {
            reader.onload = null;
            if (reader.readyState === FileReader.LOADING) reader.abort();
        };
    }, [file]);

    return src ? <EvidenceImage src={src} alt={file.name} /> : null;
}

export default function ImageUpload({ files, onChange }) {
    const [error, setError] = useState("");

    function choose(event) {
        const selected = Array.from(event.target.files);
        setError("");
        if (selected.length > 5 || selected.some(file => !types.includes(file.type) || file.size > 5 * 1024 ** 2)) {
            event.target.value = "";
            onChange([]);
            setError("Choose up to five JPG, PNG or WebP photos, 5 MB each.");
            return;
        }
        onChange(selected);
    }

    return <div className="upload-field">
        <label>Photographic evidence <input type="file" accept={types.join(",")}
            multiple onChange={choose} /></label>
        <small>Optional · up to 5 JPG, PNG or WebP photos, 5 MB each.</small>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="photo-grid">{files.map((file, index) => <FilePreview key={`${index}-${file.name}-${file.size}-${file.lastModified}`} file={file} />)}</div>
    </div>;
}
