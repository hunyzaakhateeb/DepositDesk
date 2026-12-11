export default function ResourceState({ resource, label = "Loading…" }) {
    if (resource.loading) return <p role="status" className="notice">{label}</p>;
    if (!resource.error) return null;

    return <div className="notice error" role="alert">
        {resource.error} <button className="secondary" onClick={resource.reload}>Retry</button>
    </div>;
}
