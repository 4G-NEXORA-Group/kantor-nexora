import { useMemo, useState } from "react";
import {
  AlertTriangle, Check, CheckCircle2, Clock3, ExternalLink, FileCheck2,
  History, Info, LockKeyhole, Plus, Save, ShieldCheck, X, XCircle
} from "lucide-react";
import type {
  ApprovalAuditEntry, ApprovalDetails, ApprovalRequest, ApprovalStatus, NewApprovalRequest
} from "./approvalData";

type Decision = "Disetujui" | "Ditolak" | "Disetujui (simulasi)" | "Ditolak (simulasi)";

type Props = {
  approvals: ApprovalRequest[];
  history: ApprovalAuditEntry[];
  demoMode: boolean;
  loading?: boolean;
  onSaveDetails: (id: string, details: ApprovalDetails) => void | Promise<void>;
  onDecision: (id: string, decision: Decision, note: string) => void | Promise<void>;
  onCreateRequest: (request: NewApprovalRequest) => void | Promise<void>;
};

function validHttpUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}

function missingRequirements(request: ApprovalRequest, details: ApprovalDetails) {
  if (request.category === "Publikasi eksternal") {
    return [
      { label: "Tautan draft atau pratinjau konten", done: validHttpUrl(details.draftUrl) },
      { label: "Kanal publikasi", done: Boolean(details.channel.trim()) },
      { label: "Target audiens", done: Boolean(details.targetAudience.trim()) },
      { label: "Tanggal dan waktu publikasi", done: Boolean(details.plannedPublishAt) },
      { label: "Hak penggunaan aset sudah diperiksa", done: details.rightsConfirmed }
    ];
  }
  const amount = Number(details.budgetAmount.replace(/[^0-9]/g, ""));
  return [
    { label: "Nama penyedia layanan", done: Boolean(details.provider.trim()) },
    { label: "Nominal biaya yang jelas", done: Number.isFinite(amount) && amount > 0 },
    { label: "Periode penagihan", done: Boolean(details.billingCycle.trim()) },
    { label: "Tujuan dan manfaat bisnis", done: Boolean(details.purpose.trim()) },
    { label: "Tautan penawaran atau rincian harga", done: validHttpUrl(details.quotationUrl) }
  ];
}

function statusClass(status: ApprovalStatus) {
  if (status.startsWith("Disetujui")) return "approved";
  if (status.startsWith("Ditolak")) return "rejected";
  return "pending";
}

function formatDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" });
}

export default function ApprovalCenter({ approvals, history, demoMode, loading = false, onSaveDetails, onDecision, onCreateRequest }: Props) {
  const [filter, setFilter] = useState<"Semua" | "Menunggu" | "Diputuskan">("Semua");
  const [search, setSearch] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [draft, setDraft] = useState<ApprovalDetails | null>(null);
  const [decision, setDecision] = useState<{ id: string; value: Decision } | null>(null);
  const [decisionNote, setDecisionNote] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [actionError, setActionError] = useState(\"\");
  const [createOpen, setCreateOpen] = useState(false);
  const [createDraft, setCreateDraft] = useState<NewApprovalRequest>({title:"",category:"Publikasi eksternal",owner:"4G Central AI",summary:"",risk:"Tinggi"});
  const approveDecision: Decision = demoMode ? "Disetujui (simulasi)" : "Disetujui";
  const rejectDecision: Decision = demoMode ? "Ditolak (simulasi)" : "Ditolak";

  const pendingCount = approvals.filter(item => item.status === "Menunggu").length;
  const readyCount = approvals.filter(item => item.status === "Menunggu" && missingRequirements(item, item.details).every(x => x.done)).length;
  const decidedCount = approvals.length - pendingCount;
  const filtered = useMemo(() => approvals.filter(item => {
    const matchesFilter = filter === "Semua" ||
      (filter === "Menunggu" && item.status === "Menunggu") ||
      (filter === "Diputuskan" && item.status !== "Menunggu");
    const haystack = (item.title + " " + item.owner + " " + item.category).toLowerCase();
    return matchesFilter && haystack.includes(search.toLowerCase());
  }), [approvals, filter, search]);

  function openDetails(item: ApprovalRequest) {
    if (expandedId === item.id) {
      setExpandedId(null);
      setDraft(null);
      return;
    }
    setExpandedId(item.id);
    setDraft({ ...item.details });
  }

  function updateDraft<K extends keyof ApprovalDetails>(key: K, value: ApprovalDetails[K]) {
    setDraft(current => current ? { ...current, [key]: value } : current);
  }

  async function saveDetails(item: ApprovalRequest) {
    if (!draft || saving) return;
    setActionError("");
    setSaving(true);
    try { await onSaveDetails(item.id, draft); }
    catch (error) { setActionError(error instanceof Error ? error.message : "Detail tidak dapat disimpan."); }
    finally { setSaving(false); }
  }

  function openDecision(item: ApprovalRequest, value: Decision) {
    if (value.startsWith("Disetujui") && !missingRequirements(item, item.details).every(x => x.done)) return;
    setDecision({ id: item.id, value });
    setDecisionNote("");
    setConfirmed(false);
  }

  function closeDecision() {
    setDecision(null);
    setDecisionNote("");
    setConfirmed(false);
  }

  async function submitNewRequest() {
    if(saving || !createDraft.title.trim() || !createDraft.owner.trim() || !createDraft.summary.trim()) return;
    setSaving(true);
    setActionError("");
    try {
      await onCreateRequest({...createDraft,title:createDraft.title.trim(),owner:createDraft.owner.trim(),summary:createDraft.summary.trim()});
      setCreateDraft({title:"",category:"Publikasi eksternal",owner:"4G Central AI",summary:"",risk:"Tinggi"});
      setCreateOpen(false);
    } catch (error) {
      setActionError(error instanceof Error ? error.message : "Permintaan baru tidak dapat dibuat.");
    } finally { setSaving(false); }
  }

  async function submitDecision() {
    if (!decision || !confirmed || saving) return;
    if (decision.value.startsWith("Ditolak") && decisionNote.trim().length < 10) return;
    setSaving(true);
    setActionError("");
    try {
      await onDecision(decision.id, decision.value, decisionNote.trim());
      closeDecision();
      setExpandedId(null);
      setDraft(null);
    } catch (error) {
      setActionError(error instanceof Error ? error.message : "Keputusan tidak dapat dicatat.");
    } finally { setSaving(false); }
  }

  return <section className="approval-center">
    <div className="page-intro approval-intro">
      <span className="eyebrow">FOUNDER CONTROL</span>
      <h2>Approval Center</h2>
      <p>Periksa rincian, bukti, risiko, dan konsekuensi sebelum mengambil keputusan. Tindakan eksternal, finansial, legal, publikasi, dan perubahan produksi tetap memerlukan persetujuan Founder.</p>
    </div>

    <div className="approval-safety-banner">
      <div className="approval-safety-icon"><LockKeyhole size={19}/></div>
      <div>
        <b>Approval-first · Kendali tetap di tangan Founder</b>
        <p>{demoMode ? "Persetujuan masih berupa simulasi browser. Tidak ada konten yang dipublikasikan, layanan yang dibeli, atau transaksi yang dijalankan." : "Keputusan dan perubahan detail dicatat ke database bersama. Pencatatan keputusan tidak otomatis mempublikasikan konten, membeli layanan, mengirim pesan, atau menjalankan tindakan eksternal."}</p>
      </div>
    </div>

    <div className="approval-metrics">
      <div className="approval-metric"><span>MENUNGGU</span><strong>{pendingCount}</strong><small>Belum diputuskan</small></div>
      <div className="approval-metric"><span>SIAP DITINJAU</span><strong>{readyCount}</strong><small>Informasi wajib lengkap</small></div>
      <div className="approval-metric"><span>RIWAYAT KEPUTUSAN</span><strong>{decidedCount}</strong><small>{demoMode ? "Keputusan simulasi" : "Keputusan tercatat"}</small></div>
    </div>

    <section className="panel approval-queue">
      <div className="panel-head approval-queue-head">
        <div><span className="eyebrow">REVIEW QUEUE</span><h3>Permintaan persetujuan</h3></div>
        <input className="approval-search" aria-label="Cari permintaan" value={search} onChange={event => setSearch(event.target.value)} placeholder="Cari permintaan..."/>
      </div>
      {actionError && <div className="approval-request-error" role="alert">{actionError}</div>}
      <div className="approval-filters" role="tablist" aria-label="Filter permintaan">
        {(["Semua", "Menunggu", "Diputuskan"] as const).map(value =>
          <button key={value} className={filter === value ? "active" : ""} onClick={() => setFilter(value)}>{value}</button>
        )}
      </div>
      <div className="approval-create-toggle">
        <button className="approval-save-btn" onClick={()=>setCreateOpen(value=>!value)}><Plus size={14}/>{createOpen?"Tutup formulir":"Ajukan permintaan persetujuan"}</button>
      </div>
      {createOpen && <div className="approval-new-request">
        <div><span className="eyebrow">NEW APPROVAL REQUEST</span><h4>Buat permintaan untuk ditinjau Founder</h4></div>
        <p className="approval-helper">Permintaan baru akan masuk dengan status Menunggu. Keputusan belum menjalankan publikasi, pembelian, atau tindakan eksternal.</p>
        <div className="approval-form-grid">
          <label className="approval-field approval-field-wide">Judul permintaan
            <input value={createDraft.title} onChange={event=>setCreateDraft(p=>({...p,title:event.target.value}))} placeholder="Contoh: Publikasi pengumuman perusahaan"/>
          </label>
          <label className="approval-field">Jenis permintaan
            <select value={createDraft.category} onChange={event=>setCreateDraft(p=>({...p,category:event.target.value as NewApprovalRequest["category"]}))}>
              <option value="Publikasi eksternal">Publikasi eksternal</option>
              <option value="Pengeluaran">Pengeluaran / layanan berbayar</option>
            </select>
          </label>
          <label className="approval-field">Pemohon / divisi
            <input value={createDraft.owner} onChange={event=>setCreateDraft(p=>({...p,owner:event.target.value}))} placeholder="Nama agent atau divisi"/>
          </label>
          <label className="approval-field">Tingkat risiko
            <select value={createDraft.risk} onChange={event=>setCreateDraft(p=>({...p,risk:event.target.value as NewApprovalRequest["risk"]}))}>
              <option value="Sedang">Sedang</option><option value="Tinggi">Tinggi</option>
            </select>
          </label>
          <label className="approval-field approval-field-wide">Tujuan dan ringkasan permintaan
            <textarea value={createDraft.summary} onChange={event=>setCreateDraft(p=>({...p,summary:event.target.value}))} placeholder="Jelaskan alasan, hasil yang diharapkan, dan konteks permintaan..."/>
          </label>
        </div>
        <div className="approval-detail-actions">
          <button className="approval-save-btn" disabled={saving||!createDraft.title.trim()||!createDraft.owner.trim()||!createDraft.summary.trim()} onClick={()=>void submitNewRequest()}><Plus size={14}/>{saving?"Menyimpan...":"Masukkan ke antrean"}</button>
        </div>
      </div>}

      {loading && <div className="approval-empty"><Clock3 size={18}/><span>Memuat data persetujuan dari database...</span></div>}
      {!loading && filtered.length === 0 && <div className="approval-empty"><Info size={18}/><span>Tidak ada permintaan yang cocok dengan filter ini.</span></div>}

      {filtered.map(item => {
        const checks = missingRequirements(item, item.details);
        const complete = checks.every(check => check.done);
        const isOpen = expandedId === item.id;
        return <article className="approval-request" key={item.id}>
          <div className="approval-request-top">
            <div className="approval-symbol"><ShieldCheck size={19}/></div>
            <div className="approval-detail">
              <div className="approval-title-line"><b>{item.title}</b><span className={`approval-status ${statusClass(item.status)}`}>{item.status}</span></div>
              <small>{item.id} · {item.owner} · {item.category}</small>
              <p>{item.summary}</p>
              <div className="approval-meta"><span><Clock3 size={12}/> {formatDate(item.requestedAt)}</span><span className={item.risk === "Tinggi" ? "risk-high" : "risk-medium"}><AlertTriangle size={12}/> Risiko {item.risk}</span><span className={complete ? "check-ready" : "check-incomplete"}>{checks.filter(x => x.done).length}/{checks.length} persyaratan terpenuhi</span></div>
            </div>
            <button className="approval-open-btn" onClick={() => openDetails(item)}>{isOpen ? "Tutup detail" : "Periksa detail"}</button>
          </div>

          {isOpen && draft && <div className="approval-detail-panel">
            <div className="approval-detail-heading"><div><span className="eyebrow">REVIEW MATERIAL</span><h4>Detail permintaan dan bukti</h4></div><span className={complete ? "approval-complete" : "approval-incomplete"}>{complete ? <CheckCircle2 size={14}/> : <AlertTriangle size={14}/>} {complete ? "Siap ditinjau" : "Informasi belum lengkap"}</span></div>
            <p className="approval-helper">{demoMode ? "Lengkapi data yang belum tersedia. Perubahan hanya tersimpan pada browser ini." : "Lengkapi data yang belum tersedia. Perubahan akan disimpan pada database bersama setelah tombol Simpan detail ditekan."}</p>

            {item.category === "Publikasi eksternal" ? <div className="approval-form-grid">
              <label className="approval-field approval-field-wide">Tautan draft atau pratinjau konten
                <input type="url" value={draft.draftUrl} onChange={event => updateDraft("draftUrl", event.target.value)} placeholder="https://..."/>
              </label>
              <label className="approval-field">Kanal publikasi
                <input value={draft.channel} onChange={event => updateDraft("channel", event.target.value)} placeholder="Contoh: Website resmi / Instagram"/>
              </label>
              <label className="approval-field">Target audiens
                <input value={draft.targetAudience} onChange={event => updateDraft("targetAudience", event.target.value)} placeholder="Siapa yang akan melihat konten?"/>
              </label>
              <label className="approval-field">Rencana tanggal dan waktu
                <input type="datetime-local" value={draft.plannedPublishAt} onChange={event => updateDraft("plannedPublishAt", event.target.value)}/>
              </label>
              <label className="approval-check-field"><input type="checkbox" checked={draft.rightsConfirmed} onChange={event => updateDraft("rightsConfirmed", event.target.checked)}/> Saya telah memeriksa hak penggunaan gambar, musik, logo, dan materi pihak ketiga.</label>
            </div> : <div className="approval-form-grid">
              <label className="approval-field">Penyedia layanan
                <input value={draft.provider} onChange={event => updateDraft("provider", event.target.value)} placeholder="Nama perusahaan / layanan"/>
              </label>
              <label className="approval-field">Nominal biaya (IDR)
                <input inputMode="numeric" value={draft.budgetAmount} onChange={event => updateDraft("budgetAmount", event.target.value)} placeholder="Contoh: 150000"/>
              </label>
              <label className="approval-field">Periode penagihan
                <input value={draft.billingCycle} onChange={event => updateDraft("billingCycle", event.target.value)} placeholder="Bulanan / tahunan / sekali bayar"/>
              </label>
              <label className="approval-field">Tujuan dan manfaat bisnis
                <input value={draft.purpose} onChange={event => updateDraft("purpose", event.target.value)} placeholder="Mengapa layanan ini dibutuhkan?"/>
              </label>
              <label className="approval-field approval-field-wide">Tautan penawaran atau rincian harga
                <input type="url" value={draft.quotationUrl} onChange={event => updateDraft("quotationUrl", event.target.value)} placeholder="https://..."/>
              </label>
            </div>}

            <div className="approval-requirements">
              <b>Checklist wajib sebelum persetujuan</b>
              <div>{checks.map(check => <span key={check.label} className={check.done ? "done" : "missing"}>{check.done ? <Check size={13}/> : <X size={13}/>} {check.label}</span>)}</div>
            </div>
            <div className="approval-detail-actions">
              <button className="approval-save-btn" disabled={saving} onClick={() => saveDetails(item)}><Save size={14}/> {saving ? "Menyimpan..." : "Simpan detail"}</button>
              {item.status === "Menunggu" && <>
                <button className="approval-accept-btn" disabled={!complete || saving} title={!complete ? "Lengkapi semua persyaratan dan simpan detail terlebih dahulu." : "Buka konfirmasi Founder"} onClick={() => openDecision(item, approveDecision)}><CheckCircle2 size={14}/> {demoMode ? "Setujui (simulasi)" : "Setujui"}</button>
                <button className="approval-reject-btn" disabled={saving} onClick={() => openDecision(item, rejectDecision)}><XCircle size={14}/> Tolak</button>
              </>}
              {item.status !== "Menunggu" && <span className="approval-decided-note">Diputuskan: {formatDate(item.decidedAt || item.requestedAt)}</span>}
            </div>
            {item.decisionNote && <div className="approval-saved-note"><b>Catatan keputusan:</b> {item.decisionNote}</div>}
          </div>}
        </article>;
      })}
    </section>

    <section className="panel approval-history">
      <div className="panel-head"><div><span className="eyebrow">AUDIT TRAIL</span><h3>Riwayat aktivitas</h3></div><span className="approval-history-count">{history.length} catatan</span></div>
      {history.length === 0 ? <div className="approval-empty"><History size={17}/><span>Belum ada aktivitas. Perubahan detail dan keputusan Founder akan tercatat di sini.</span></div> :
        <div className="approval-history-list">{[...history].reverse().map(entry => <div className="approval-history-entry" key={entry.id}><span className="approval-history-mark"><History size={14}/></span><div><b>{entry.action} · {entry.approvalTitle}</b><small>{entry.actor} · {formatDate(entry.createdAt)}</small>{entry.note && <p>{entry.note}</p>}</div></div>)}</div>}
    </section>

    {decision && <div className="approval-modal-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) closeDecision(); }}>
      <div className="approval-modal" role="dialog" aria-modal="true" aria-labelledby="approval-modal-title">
        <button className="approval-modal-close" aria-label="Tutup" onClick={closeDecision}><X size={18}/></button>
        <span className="eyebrow">FOUNDER CONFIRMATION</span>
        <h3 id="approval-modal-title">{decision.value.startsWith("Disetujui") ? "Konfirmasi persetujuan" : "Konfirmasi penolakan"}</h3>
        <div className="approval-modal-warning"><AlertTriangle size={17}/><p>{demoMode ? "Ini hanya simulasi. Konfirmasi tidak akan menjalankan tindakan eksternal." : "Keputusan ini akan dicatat secara permanen pada database dan masuk ke riwayat audit. Tidak ada publikasi, pembelian, pembayaran, atau tindakan eksternal yang dijalankan oleh pencatatan ini."}</p></div>
        <label className="approval-field">Catatan Founder {decision.value.startsWith("Ditolak") ? "(wajib, minimal 10 karakter)" : "(opsional)"}
          <textarea value={decisionNote} onChange={event => setDecisionNote(event.target.value)} placeholder="Tuliskan alasan atau arahan keputusan..."/>
        </label>
        <label className="approval-modal-confirm"><input type="checkbox" checked={confirmed} onChange={event => setConfirmed(event.target.checked)}/> {demoMode ? "Saya memahami bahwa ini hanya perubahan status demo." : "Saya sudah memeriksa informasi dan menyetujui pencatatan keputusan ini. Saya memahami bahwa tindakan eksternal belum dijalankan."}</label>
        <div className="approval-modal-actions"><button className="approval-modal-cancel" disabled={saving} onClick={closeDecision}>Kembali</button><button className={decision.value.startsWith("Disetujui") ? "approval-accept-btn" : "approval-reject-btn"} disabled={!confirmed || saving || (decision.value.startsWith("Ditolak") && decisionNote.trim().length < 10)} onClick={submitDecision}>{saving ? "Menyimpan..." : demoMode ? "Konfirmasi simulasi" : "Catat keputusan"}</button></div>
      </div>
    </div>}
  </section>;
}
