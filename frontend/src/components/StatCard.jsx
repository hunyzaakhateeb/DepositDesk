export default function StatCard({ title, value, icon: Icon }) {
    return <div className="stat-card">
        {Icon && <span className="icon-tile"><Icon size={19} /></span>}
        <p>{title}</p><strong>{value}</strong>
    </div>;
}
