import { useEffect, useState } from "react";
import api, { errorMessage } from "./api";

export default function useResource(path) {
    const [result, setResult] = useState(null);
    const [revision, setRevision] = useState(0);

    useEffect(() => {
        if (!path) return;
        const request = new AbortController();
        api.get(path, { signal: request.signal })
            .then(({ data }) => setResult({ path, revision, data }))
            .catch(error => {
                if (!request.signal.aborted) {
                    setResult({ path, revision, error: errorMessage(error, "Unable to load this information.") });
                }
            });
        return () => request.abort();
    }, [path, revision]);

    const current = result?.path === path && result?.revision === revision ? result : null;
    return {
        data: current?.data,
        error: current?.error,
        loading: Boolean(path && !current),
        reload: () => setRevision(value => value + 1)
    };
}
