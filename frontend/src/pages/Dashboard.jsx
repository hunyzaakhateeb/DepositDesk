import { Link } from "react-router-dom";
import { ArrowUpRight, Building2, ClipboardCheck, Users, Wallet, Receipt, CheckCircle2, CircleMinus } from "lucide-react";
import useAuth from "../context/useAuth";
import StatCard from "../components/StatCard";
import ResourceState from "../components/ResourceState";
import useResource from "../services/useResource";
import { formatDate, money } from "../utils/format";

export default function Dashboard() {
    const { user } = useAuth();
    const resource = useResource("/dashboard");
    const stats = resource.data;
    const landlord = user.role === "landlord";
    const occupancy = stats?.properties ? (stats.occupied / stats.properties) * 100 : 0;

    return <>
        <header className="page-heading"><h1>Welcome, {user.name}</h1>
            <p>{landlord ? "Your properties, handovers and deposit settlements at a glance."
                : "Your rentals, inspection reviews and refund progress at a glance."}</p>
        </header>
        <ResourceState resource={resource} label="Loading dashboard…" />
        {stats && <>
            <div className="stats-grid overview">
                <StatCard title={landlord ? "Total properties" : "My rental properties"} value={stats.properties} icon={Building2} />
                <StatCard title="Active tenancies" value={stats.tenancies} icon={Users} />
                <StatCard title="Security deposits" value={money(stats.deposits)} icon={Wallet} />
                <StatCard title="Accepted deductions" value={money(stats.deductions)} icon={CircleMinus} />
                <StatCard title={`Pending refunds · ${stats.pendingRefunds}`} value={money(stats.refunds)} icon={Receipt} />
                <StatCard title={`Completed refunds · ${stats.completedRefunds}`} value={money(stats.refunded)} icon={CheckCircle2} />
                <StatCard title={landlord ? "Pending inspection approvals" : "Inspections awaiting your review"}
                    value={landlord ? stats.pendingApprovals : stats.approvalsForYou} icon={ClipboardCheck} />
            </div>
            <div className="dashboard-grid">
                <section className="panel">
                    <h2>{landlord ? "Property occupancy" : "Your handovers"}</h2>
                    {landlord ? <>
                        {stats.properties > 0 && <div className="occupancy-bar" role="img"
                            aria-label={`${stats.occupied} occupied and ${stats.available} available properties`}>
                            <span style={{ width: `${occupancy}%` }} /></div>}
                        <dl className="facts"><div><dt>Occupied</dt><dd>{stats.occupied}</dd></div>
                            <div><dt>Available</dt><dd>{stats.available}</dd></div></dl>
                        <Link to="/properties" className="button secondary">Manage properties <ArrowUpRight size={15} /></Link>
                    </> : <>
                        <p>{stats.approvalsForYou ? `${stats.approvalsForYou} inspection(s) need your review.` : "You have no inspections waiting for your review."}</p>
                        <div className="actions"><Link to="/move-in" className="button secondary">Move-in</Link>
                            <Link to="/move-out" className="button secondary">Move-out</Link></div>
                    </>}
                </section>
                <section className="panel">
                    <h2>Recent activity</h2>
                    {stats.activity.length ? <ul className="activity-list">{stats.activity.map(item => (
                        <li key={item.id}><Link to={item.link}>{item.label}</Link>
                            <span>{item.property} · {formatDate(item.date)}</span></li>
                    ))}</ul> : <p>Activity will appear as tenancies, inspections and deposits are recorded.</p>}
                </section>
            </div>
        </>}
    </>;
}
