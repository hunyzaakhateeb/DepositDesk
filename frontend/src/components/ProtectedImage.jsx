import { useEffect, useState } from "react";
import api, { photoUrl } from "../services/api";
import EvidenceImage from "./EvidenceImage";

export default function ProtectedImage({ tenancyId, filename, alt = "Property evidence" }) {
    const path = photoUrl(tenancyId, filename);
    const [result, setResult] = useState(null);
    useEffect(() => {
        const controller = new AbortController();
        let url;
        api.get(path, { responseType: "blob", signal: controller.signal }).then(({ data }) => {
            if (controller.signal.aborted) return;
            url = URL.createObjectURL(data);
            setResult({ path, url });
        }).catch(() => {
            if (!controller.signal.aborted) setResult({ path });
        });
        return () => {
            controller.abort();
            if (url) URL.revokeObjectURL(url);
        };
    }, [path]);

    if (result?.path !== path) return <small>Loading photo…</small>;
    return result.url ? <EvidenceImage src={result.url} alt={alt} /> : <small>Photo unavailable</small>;
}
