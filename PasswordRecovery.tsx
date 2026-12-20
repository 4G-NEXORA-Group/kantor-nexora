import { useState, type FormEvent } from "react";
import { ArrowRight, KeyRound, ShieldCheck } from "lucide-react";
import { supabase } from "./supabaseClient";

type Props = {
  onComplete: () => void;
};

export default function PasswordRecovery({ onComplete }: Props) {
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (password.length < 8) {
      setError("Gunakan password minimal 8 karakter.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Konfirmasi password belum sama.");
      return;
    }
    if (!supabase) {
      setError("Koneksi pemulihan tidak tersedia. Hubungi administrator proyek.");
      return;
    }

    setBusy(true);
    try {
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
      if (sessionError || !sessionData.session) {
        setError("Tautan pemulihan tidak valid atau sudah kedaluwarsa. Minta tautan baru dari halaman login.");
        return;
      }

      const { error: updateError } = await supabase.auth.updateUser({ password });
      if (updateError) {
        setError(updateError.message);
        return;
      }

      setSuccess("Password berhasil diperbarui. Sesi pemulihan akan ditutup; silakan masuk dengan password baru.");
      await supabase.auth.signOut();
      onComplete();
    } catch {
      setError("Password belum berhasil diperbarui. Periksa koneksi lalu coba lagi.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="founder-auth-shell">
      <div className="founder-auth-card">
        <div className="founder-auth-brand">
          <img className="founder-auth-logo" src={import.meta.env.BASE_URL+"brand/4g-nexora-logo.jpg"} alt="Logo 4G Group"/>
          <div><b>4G NEXORA GROUP</b><small>VIRTUAL HEADQUARTERS</small></div>
        </div>
        <div className="founder-auth-icon"><KeyRound size={23}/></div>
        <span className="eyebrow">SECURE PASSWORD RECOVERY</span>
        <h1>Buat password baru.</h1>
        <p className="founder-auth-description">
          Atur password baru untuk akun Founder perusahaan. Gunakan password yang kuat dan jangan membagikannya kepada siapa pun.
        </p>
        <form onSubmit={handleSubmit} className="founder-auth-form">
          <label>Password baru
            <input
              type="password"
              autoComplete="new-password"
              minLength={8}
              required
              value={password}
              onChange={event=>setPassword(event.target.value)}
              placeholder="Minimal 8 karakter"
            />
          </label>
          <label>Ulangi password baru
            <input
              type="password"
              autoComplete="new-password"
              minLength={8}
              required
              value={confirmPassword}
              onChange={event=>setConfirmPassword(event.target.value)}
              placeholder="Ketik ulang password baru"
            />
          </label>
          {error && <div className="founder-auth-error" role="alert">{error}</div>}
          {success && <div className="founder-auth-assurance" role="status">{success}</div>}
          <button className="founder-auth-submit" type="submit" disabled={busy || password.length < 8 || !confirmPassword}>
            {busy ? "Memperbarui password..." : "Simpan password baru"} <ArrowRight size={16}/>
          </button>
        </form>
        <div className="founder-auth-assurance">
          <ShieldCheck size={16}/>
          <span>Akses Founder dan data perusahaan tidak diubah oleh proses pemulihan password ini.</span>
        </div>
      </div>
    </main>
  );
}
