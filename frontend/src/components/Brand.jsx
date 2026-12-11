import { KeyRound } from "lucide-react";
import { Link } from "react-router-dom";

export default function Brand({ to = "/" }) {
    return <Link to={to} className="brand"><span><KeyRound size={21} strokeWidth={2} /></span>DepositDesk</Link>;
}
