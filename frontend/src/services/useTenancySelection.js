import { useSearchParams } from "react-router-dom";

export default function useTenancySelection() {
    const [params, setParams] = useSearchParams();
    return [params.get("tenancy") ?? "", id => setParams(id ? { tenancy: id } : {})];
}
