import { useState, type FormEvent } from "react";
import { ArrowRight, Eye, EyeOff, LockKeyhole, ShieldCheck } from "lucide-react";

type Props = {
  onSubmit: (email: string, password: string) => Promise<string | null>;
  onForgotPassword: (email: string) => Promise<string | null>;
};

export default function FounderLogin({ onSubmit, onForgotPassword }: Props) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [recoveryMessage, setRecoveryMessage] = useState("");
  const [recoveryError, setRecoveryError] = useState("");
  const [recoveryLoading, setRecoveryLoading] = useState(false);

  async function handleForgotPassword() {
    setRecoveryMessage("");
    setRecoveryError("");
    if (!email.trim()) {
      setRecoveryError("Masukkan email perusahaan terlebih dahulu.");
      return;
    }
    setRecoveryLoading(true);
    try {
      const result = await onForgotPassword(email.trim());
      if (result) setRecoveryError(result);
      else setRecoveryMessage("Jika email terdaftar, tautan pemulihan telah diminta. Periksa Inbox dan Spam.");
    } catch {
      setRecoveryError("Permintaan pemulihan gagal dikirim. Coba lagi beberapa saat lagi.");
    } finally {
      setRecoveryLoading(false);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      const result = await onSubmit(email.trim(), password);
      if (result) setError(result);
    } catch {
      setError("Login tidak dapat diproses. Periksa koneksi dan konfigurasi layanan.");
    } finally {
      setLoading(false);
    }
  }

  return <main className="founder-auth-shell">
    <div className="founder-auth-card">
      <div className="founder-auth-brand">
        <img className="founder-auth-logo" src={import.meta.env.BASE_URL+"brand/4g-nexora-logo.jpg"} alt="Logo 4G Group"/>
        <div><b>4G NEXORA GROUP</b><small>VIRTUAL HEADQUARTERS</small></div>
      </div>
      <div className="founder-auth-icon"><LockKeyhole size={23}/></div>
      <span className="eyebrow">RESTRICTED FOUNDER ACCESS</span>
      <h1>Selamat datang kembali.</h1>
      <p className="founder-auth-description">Masuk ke pusat kendali 4G NEXORA Group menggunakan akun Founder yang telah diundang dan diberi akses.</p>
      <form onSubmit={handleSubmit} className="founder-auth-form">
        <label>Email Founder
          <input autoComplete="username" type="email" required value={email} onChange={event=>setEmail(event.target.value)} placeholder="email@perusahaan.com"/>
        </label>
        <label>Password
          <div className="founder-password-field">
            <input autoComplete="current-password" type={showPassword ? "text" : "password"} required minLength={8} value={password} onChange={event=>setPassword(event.target.value)} placeholder="Masukkan password"/>
            <button type="button" aria-label={showPassword ? "Sembunyikan password" : "Tampilkan password"} onClick={()=>setShowPassword(value=>!value)}>{showPassword ? <EyeOff size={17}/> : <Eye size={17}/>}</button>
          </div>
        </label>
        <button
          type="button"
          onClick={()=>void handleForgotPassword()}
          disabled={recoveryLoading}
          style={{justifySelf:"end",border:0,background:"transparent",color:"#86ded2",fontSize:"10px",padding:"2px 0",opacity:recoveryLoading?0.6:1}}
        >
          {recoveryLoading ? "Mengirim permintaan..." : "Lupa password?"}
        </button>
        {recoveryError && <div className="founder-auth-error" role="alert">{recoveryError}</div>}
        {recoveryMessage && <div className="founder-auth-assurance" role="status">{recoveryMessage}</div>}
        {error && <div className="founder-auth-error" role="alert">{error}</div>}
        <button className="founder-auth-submit" type="submit" disabled={loading || !email.trim() || !password}>
          {loading ? "Memverifikasi..." : "Masuk ke Virtual HQ"} <ArrowRight size={16}/>
        </button>
      </form>
      <div className="founder-auth-assurance"><ShieldCheck size={16}/><span>Akses terbatas. Pendaftaran publik dinonaktifkan. Hak Founder diverifikasi melalui database.</span></div>
      <small className="founder-auth-help">Tautan pemulihan hanya dikirim ke email akun perusahaan yang terdaftar.</small>
    </div>
  </main>;
}
