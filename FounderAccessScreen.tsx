import { LockKeyhole, LogOut, ShieldAlert } from "lucide-react";

type Props = {
  title: string;
  message: string;
  email?: string;
  onSignOut?: () => void;
  loading?: boolean;
};

export default function FounderAccessScreen({ title, message, email, onSignOut, loading = false }: Props) {
  return <main className="founder-auth-shell">
    <div className="founder-auth-card founder-access-card">
      <div className="founder-auth-brand">
        <img className="founder-auth-logo" src={import.meta.env.BASE_URL+"brand/4g-nexora-logo.jpg"} alt="Logo 4G Group"/>
        <div><b>4G NEXORA GROUP</b><small>VIRTUAL HEADQUARTERS</small></div>
      </div>
      <div className="founder-auth-icon">{loading ? <LockKeyhole size={23}/> : <ShieldAlert size={23}/>}</div>
      <span className="eyebrow">FOUNDER SECURITY CHECK</span>
      <h1>{title}</h1>
      <p className="founder-auth-description">{message}</p>
      {email && <div className="founder-access-email">{email}</div>}
      {onSignOut && <button className="founder-auth-submit" onClick={onSignOut}><LogOut size={16}/> Keluar dari akun</button>}
      <div className="founder-auth-assurance"><LockKeyhole size={16}/><span>Area internal hanya dibuka untuk akun yang memiliki role Founder pada database.</span></div>
    </div>
  </main>;
}
