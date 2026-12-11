import { ArrowRight, ClipboardCheck, Receipt, Wallet } from "lucide-react";
import { Link } from "react-router-dom";
import Brand from "../components/Brand";
import useAuth from "../context/useAuth";

const features = [
    [ClipboardCheck, "Document property condition", "Record room-by-room inspections with clear photo evidence."],
    [Wallet, "Agree on deductions", "Review the reasons and evidence before settling the refundable balance."],
    [Receipt, "Keep a shared handover record", "Track external payments and download a PDF for each tenancy."]
];

export default function Home() {
    const { user } = useAuth();
    return <div className="landing">
        <header className="landing-header"><Brand />
            <Link className="button secondary" to={user ? "/dashboard" : "/login"}>{user ? "Dashboard" : "Sign in"}</Link>
        </header>
        <main>
            <section className="hero">
                <div className="hero-copy">
                    <h1>A clearer rental handover.</h1>
                    <p>Document property conditions, agree on deposit deductions, and keep inspection and refund records in one place.</p>
                    <Link className="button" to={user ? "/dashboard" : "/register"}>
                        {user ? "Open dashboard" : "Create an account"} <ArrowRight size={18} />
                    </Link>
                </div>
                <div className="hero-image" role="img" aria-label="Keys and a notebook inside a rental apartment" />
            </section>
            <section className="landing-features" aria-label="DepositDesk features">
                {features.map(([Icon, title, text]) => <article key={title}>
                    <span className="icon-tile"><Icon size={20} /></span>
                    <h2>{title}</h2><p>{text}</p>
                </article>)}
            </section>
        </main>
    </div>;
}
