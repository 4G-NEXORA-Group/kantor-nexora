import { useEffect, useMemo, useState } from "react";
import { supabase } from "./supabaseClient";
import { AlertCircle, Bot, CheckCircle2, Clock3, Inbox, RefreshCw, Save, ShieldCheck, Sparkles } from "lucide-react";

type Inquiry = {
  id: string;
  request_type: string;
  service_interest: string;
  budget_range: string;
  message_redacted: string;
  source_path: string;
  status: string;
  priority: string;
  internal_note: string;
  privacy_consent_at: string;
  reviewed_at: string | null;
  reviewed_by: string | null;
  created_at: string;
  updated_at: string;
  ai_analysis_status: string;
  ai_run_id: string | null;
  ai_error: string;
  ai_attempts: number;
  ai_completed_at: string | null;
};
type Contact = {
  inquiry_id: string;
  contact_name: string;
  company_name: string;
  contact_email: string;
  contact_phone: string;
  raw_message: string;
};
type Lead = Inquiry & { contact: Contact | null };

const statusLabels: Record<string, string> = {
  new: "Baru masuk",
  reviewing: "Ditinjau",
  waiting_customer: "Menunggu pelanggan",
  qualified: "Prospek layak",
  proposal_draft: "Draft penawaran",
  won: "Berhasil",
  lost: "Tidak lanjut",
  closed: "Ditutup",
};
const priorityLabels: Record<string, string> = {
  normal: "Normal",
  high: "Tinggi",
  urgent: "Mendesak",
};
const statuses = Object.entries(statusLabels);
const priorities = Object.entries(priorityLabels);
const aiStatusLabels: Record<string, string> = {
  not_started: "Belum diproses",
  queued: "Dalam antrean",
  processing: "Sedang dianalisis",
  completed: "Analisis selesai",
  failed: "Perlu pemeriksaan",
  skipped: "Otomasi nonaktif",
};

function dateLabel(value: string) {
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function makeSalesPrompt(lead: Lead) {
  return [
    "Anda adalah 4G Sales AI dari 4G NEXORA Group.",
    "Analisis permintaan pelanggan berikut. Jangan mengarang kemampuan, harga final, atau janji.",
    "Jangan meminta atau mengungkap data kontak. Jangan mengirim pesan kepada pelanggan.",
    "",
    "Jenis permintaan: " + lead.request_type,
    "Minat layanan: " + lead.service_interest,
    "Kisaran anggaran: " + lead.budget_range,
    "Ringkasan kebutuhan yang telah disamarkan:",
    lead.message_redacted,
    "",
    "Hasilkan: (1) ringkasan kebutuhan, (2) klasifikasi prospek dan alasan, (3) informasi yang masih kurang,",
    "(4) maksimal lima pertanyaan kualifikasi, (5) rekomendasi langkah internal berikutnya.",
    "Semua hasil hanya draft internal untuk ditinjau Founder. Jangan mengirim email/WhatsApp, membuat komitmen, atau menetapkan harga final.",
  ].join("\n");
}

export default function SalesInbox({ founderId }: { founderId?: string }) {
  const [rows, setRows] = useState<Lead[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [draftStatus, setDraftStatus] = useState("new");
  const [draftPriority, setDraftPriority] = useState("normal");
  const [internalNote, setInternalNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [promptOpen, setPromptOpen] = useState(false);
  const [aiPrompt, setAiPrompt] = useState("");
  const [runningAI, setRunningAI] = useState(false);
  const [runNotice, setRunNotice] = useState("");
  const [autoSalesEnabled, setAutoSalesEnabled] = useState(true);
  const [autoSalesLimit, setAutoSalesLimit] = useState(5);
  const [autoSettingsLoading, setAutoSettingsLoading] = useState(true);
  const [autoSettingsSaving, setAutoSettingsSaving] = useState(false);

  const client = supabase;
  const selected = useMemo(
    () => rows.find((row) => row.id === selectedId) ?? null,
    [rows, selectedId],
  );
  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return rows.filter((row) => {
      if (statusFilter !== "all" && row.status !== statusFilter) return false;
      if (!term) return true;
      const contact = row.contact;
      return [
        row.service_interest,
        row.message_redacted,
        row.status,
        contact?.contact_name,
        contact?.company_name,
        contact?.contact_email,
        contact?.contact_phone,
      ].filter(Boolean).join(" ").toLowerCase().includes(term);
    });
  }, [rows, search, statusFilter]);

  async function refresh(showSpinner = true) {
    if (!client) {
      setError("Koneksi Supabase belum tersedia.");
      setLoading(false);
      return;
    }
    if (showSpinner) setRefreshing(true);
    setError("");
    try {
      const { data, error: inquiryError } = await client
        .from("crm_inquiries")
        .select("id,request_type,service_interest,budget_range,message_redacted,source_path,status,priority,internal_note,privacy_consent_at,reviewed_at,reviewed_by,created_at,updated_at,ai_analysis_status,ai_run_id,ai_error,ai_attempts,ai_completed_at")
        .order("created_at", { ascending: false })
        .limit(250);
      if (inquiryError) throw inquiryError;
      const inquiries = (data ?? []) as Inquiry[];
      const ids = inquiries.map((row) => row.id);
      let contacts: Contact[] = [];
      if (ids.length) {
        const { data: contactData, error: contactError } = await client
          .from("crm_inquiry_contacts")
          .select("inquiry_id,contact_name,company_name,contact_email,contact_phone,raw_message")
          .in("inquiry_id", ids);
        if (contactError) throw contactError;
        contacts = (contactData ?? []) as Contact[];
      }
      const byId = new Map(contacts.map((item) => [item.inquiry_id, item]));
      const merged = inquiries.map((row) => ({ ...row, contact: byId.get(row.id) ?? null }));
      setRows(merged);
      setSelectedId((current) => current && merged.some((row) => row.id === current) ? current : merged[0]?.id ?? null);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Data Sales Inbox gagal dimuat.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  useEffect(() => {
    if (!client) {
      setLoading(false);
      setAutoSettingsLoading(false);
      setError("Koneksi Supabase belum tersedia.");
      return;
    }
    void refresh(false);
    void (async () => {
      try {
        const { data, error: settingsError } = await client.from("agent_automation_settings")
          .select("auto_sales_on_new_inquiry,max_sales_ai_per_hour")
          .eq("id", true).maybeSingle();
        if (settingsError) setError("Pengaturan otomatisasi tidak dapat dibaca: " + settingsError.message);
        if (data) {
          setAutoSalesEnabled(data.auto_sales_on_new_inquiry === true);
          setAutoSalesLimit(Number(data.max_sales_ai_per_hour) || 5);
        }
      } finally {
        setAutoSettingsLoading(false);
      }
    })();
    const channel = client
      .channel("founder-sales-inbox")
      .on("postgres_changes", { event: "*", schema: "public", table: "crm_inquiries" }, () => {
        void refresh(false);
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "agent_automation_settings" }, (event: any) => {
        const row = event.new;
        if (row) {
          setAutoSalesEnabled(row.auto_sales_on_new_inquiry === true);
          setAutoSalesLimit(Number(row.max_sales_ai_per_hour) || 5);
        }
      })
      .subscribe();
    return () => { void client.removeChannel(channel); };
  }, []);

  useEffect(() => {
    if (!selected) {
      setDraftStatus("new");
      setDraftPriority("normal");
      setInternalNote("");
      setAiPrompt("");
      setPromptOpen(false);
      setRunNotice("");
      return;
    }
    setDraftStatus(selected.status);
    setDraftPriority(selected.priority);
    setInternalNote(selected.internal_note || "");
    setAiPrompt(makeSalesPrompt(selected));
    setPromptOpen(false);
    setRunNotice("");
  }, [selected?.id]);

  async function toggleAutoSales() {
    if (!client || !founderId || autoSettingsSaving || autoSettingsLoading) return;
    setAutoSettingsSaving(true);
    setError("");
    try {
      const nextValue = !autoSalesEnabled;
      const { error: updateError } = await client.from("agent_automation_settings")
        .update({ auto_sales_on_new_inquiry: nextValue, updated_by: founderId, updated_at: new Date().toISOString() })
        .eq("id", true);
      if (updateError) throw updateError;
      setAutoSalesEnabled(nextValue);
      setRunNotice(nextValue
        ? "Otomasi aktif. Permintaan baru akan dianalisis 4G Sales AI secara internal."
        : "Otomasi dinonaktifkan. Permintaan baru tetap masuk ke CRM, tetapi AI tidak berjalan otomatis.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Pengaturan otomatisasi gagal disimpan.");
    } finally {
      setAutoSettingsSaving(false);
    }
  }

  async function saveLead() {
    if (!client || !selected || !founderId) return;
    setSaving(true);
    setError("");
    try {
      const { error: updateError } = await client
        .from("crm_inquiries")
        .update({
          status: draftStatus,
          priority: draftPriority,
          internal_note: internalNote.trim(),
          reviewed_at: new Date().toISOString(),
          reviewed_by: founderId,
        })
        .eq("id", selected.id);
      if (updateError) throw updateError;
      setRows((current) => current.map((row) => row.id === selected.id
        ? { ...row, status: draftStatus, priority: draftPriority, internal_note: internalNote.trim() }
        : row));
      setRunNotice("Perubahan Sales Inbox berhasil disimpan ke database.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Perubahan gagal disimpan.");
    } finally {
      setSaving(false);
    }
  }

  async function runSalesAI() {
    if (!client || !selected || !aiPrompt.trim() || runningAI) return;
    if (aiPrompt.trim().length > 4000) {
      setError("Instruksi maksimal 4.000 karakter.");
      return;
    }
    setRunningAI(true);
    setError("");
    setRunNotice("");
    try {
      const { data, error: invokeError } = await client.functions.invoke("nexora-agent-orchestrator", {
        body: {
          channel_id: "commercial",
          prompt: aiPrompt.trim(),
          agent_ids: ["sales"],
          crm_inquiry_id: selected.id,
        },
      });
      if (invokeError || data?.error || data?.ok === false) {
        throw new Error(data?.error || invokeError?.message || "4G Sales AI menolak permintaan.");
      }
      if (data?.accepted !== true || typeof data?.run_id !== "string") {
        throw new Error("Orchestrator belum mengembalikan ID proses yang valid.");
      }
      setRunNotice("4G Sales AI menerima tugas. Run ID: " + data.run_id + ". Pantau hasilnya di AI Orchestrator dan Team Chat.");
      if (selected.status === "new") {
        const { error: statusError } = await client.from("crm_inquiries")
          .update({ status: "reviewing", reviewed_at: new Date().toISOString(), reviewed_by: founderId })
          .eq("id", selected.id);
        if (!statusError) {
          setDraftStatus("reviewing");
          setRows((current) => current.map((row) => row.id === selected.id ? { ...row, status: "reviewing" } : row));
        }
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Tugas belum berhasil diteruskan ke 4G Sales AI.");
    } finally {
      setRunningAI(false);
    }
  }

  const counts = {
    total: rows.length,
    new: rows.filter((row) => row.status === "new").length,
    reviewing: rows.filter((row) => row.status === "reviewing").length,
    qualified: rows.filter((row) => ["qualified", "proposal_draft"].includes(row.status)).length,
  };

  return (
    <div className="crm-page">
      <div className="page-intro">
        <span className="eyebrow">COMMERCIAL · CUSTOMER RELATIONSHIP</span>
        <h2>Sales Inbox</h2>
        <p>Permintaan dari website global tersimpan di CRM privat. Hanya Founder yang dapat membuka detail kontak dan memutuskan tindak lanjut.</p>
      </div>

      <div className="crm-stat-grid">
        <div className="crm-stat"><span>Total permintaan</span><strong>{counts.total}</strong><small>maksimal 250 terbaru ditampilkan</small></div>
        <div className="crm-stat"><span>Baru masuk</span><strong>{counts.new}</strong><small>belum ditinjau</small></div>
        <div className="crm-stat"><span>Sedang ditinjau</span><strong>{counts.reviewing}</strong><small>perlu tindak lanjut</small></div>
        <div className="crm-stat"><span>Prospek aktif</span><strong>{counts.qualified}</strong><small>layak / draft penawaran</small></div>
      </div>

      <section className="crm-automation-control panel">
        <div className="crm-automation-copy">
          <div className="crm-automation-heading"><Bot size={17}/><b>Otomasi 4G Sales AI</b><span className={"crm-auto-pill " + (autoSalesEnabled ? "is-on" : "is-off")}>{autoSalesEnabled ? "AKTIF" : "NONAKTIF"}</span></div>
          <p>{autoSalesEnabled
            ? "Setiap permintaan pelanggan baru otomatis dianalisis satu kali oleh 4G Sales AI menggunakan ringkasan tersamarkan. Hasil hanya draft internal."
            : "Permintaan pelanggan tetap tersimpan di CRM, tetapi analisis otomatis ditahan sampai Founder mengaktifkannya kembali."}</p>
          <small>Batas perlindungan: maksimal {autoSalesLimit} analisis otomatis per jam. Tidak ada pesan WhatsApp/email, penawaran final, atau transaksi otomatis.</small>
        </div>
        <button className={autoSalesEnabled ? "secondary crm-auto-toggle" : "primary crm-auto-toggle"} onClick={() => void toggleAutoSales()} disabled={autoSettingsLoading || autoSettingsSaving}>
          <ShieldCheck size={15}/>{autoSettingsLoading ? "Memuat..." : autoSettingsSaving ? "Menyimpan..." : autoSalesEnabled ? "Matikan otomasi" : "Aktifkan otomasi"}
        </button>
      </section>

      <div className="crm-toolbar panel">
        <div className="crm-search">
          <Inbox size={17} />
          <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Cari nama, layanan, atau kebutuhan..." />
        </div>
        <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} aria-label="Filter status">
          <option value="all">Semua status</option>
          {statuses.map(([value, label]) => <option value={value} key={value}>{label}</option>)}
        </select>
        <button className="text-btn" onClick={() => void refresh()} disabled={refreshing}>
          <RefreshCw size={15} className={refreshing ? "crm-spin" : ""} /> Segarkan
        </button>
      </div>

      {error && <div className="crm-error"><AlertCircle size={16} />{error}</div>}

      <div className="crm-layout">
        <section className="crm-list panel">
          <div className="panel-head">
            <div><span className="eyebrow">INQUIRY QUEUE</span><h3>{filtered.length} permintaan</h3></div>
            <span className="crm-live"><span /> LIVE</span>
          </div>
          {loading ? <div className="crm-empty">Memuat Sales Inbox...</div>
            : filtered.length === 0 ? <div className="crm-empty"><Inbox size={25}/><b>Belum ada permintaan</b><span>Permintaan pelanggan dari website akan muncul di sini.</span></div>
            : <div className="crm-list-items">
              {filtered.map((row) => (
                <button key={row.id} className={"crm-list-item " + (selectedId === row.id ? "selected" : "")} onClick={() => setSelectedId(row.id)}>
                  <div className="crm-list-top">
                    <b>{row.contact?.contact_name || "Kontak tidak tersedia"}</b>
                    <span className={"crm-status status-" + row.status}>{statusLabels[row.status] || row.status}</span>
                  </div>
                  <span className="crm-company">{row.contact?.company_name || "Nama bisnis belum diberikan"}</span>
                  <span className="crm-service">{row.service_interest}</span>
                  <span className={"crm-ai-status ai-" + (row.ai_analysis_status || "not_started")}>{aiStatusLabels[row.ai_analysis_status] || "Status AI belum tersedia"}</span>
                  <span className="crm-snippet">{row.message_redacted}</span>
                  <span className="crm-list-meta">{dateLabel(row.created_at)} · Prioritas {priorityLabels[row.priority] || row.priority}</span>
                </button>
              ))}
            </div>}
        </section>

        <section className="crm-detail panel">
          {!selected ? <div className="crm-empty"><Inbox size={26}/><b>Pilih permintaan pelanggan</b><span>Detail kontak, kebutuhan, dan tindakan internal akan ditampilkan di sini.</span></div> : <>
            <div className="panel-head">
              <div><span className="eyebrow">CUSTOMER REQUEST</span><h3>{selected.contact?.contact_name || "Detail pelanggan"}</h3></div>
              <span className={"crm-status status-" + selected.status}>{statusLabels[selected.status] || selected.status}</span>
            </div>
            <div className="crm-contact-grid">
              <div><small>Perusahaan / bisnis</small><b>{selected.contact?.company_name || "—"}</b></div>
              <div><small>WhatsApp</small><b>{selected.contact?.contact_phone || "—"}</b></div>
              <div><small>Email</small><b>{selected.contact?.contact_email || "—"}</b></div>
              <div><small>Minat layanan</small><b>{selected.service_interest}</b></div>
              <div><small>Kisaran anggaran</small><b>{selected.budget_range}</b></div>
              <div><small>Diterima</small><b>{dateLabel(selected.created_at)}</b></div>
            </div>
            <div className="crm-message-block">
              <div className="crm-section-label">PESAN ASLI DARI PELANGGAN</div>
              <p>{selected.contact?.raw_message || "Pesan tidak tersedia."}</p>
            </div>
            <div className="crm-source-line">Sumber: {selected.source_path} · Persetujuan privasi dicatat {dateLabel(selected.privacy_consent_at)}</div>

            <div className="crm-edit-grid">
              <label>Status
                <select value={draftStatus} onChange={(event) => setDraftStatus(event.target.value)}>
                  {statuses.map(([value, label]) => <option value={value} key={value}>{label}</option>)}
                </select>
              </label>
              <label>Prioritas
                <select value={draftPriority} onChange={(event) => setDraftPriority(event.target.value)}>
                  {priorities.map(([value, label]) => <option value={value} key={value}>{label}</option>)}
                </select>
              </label>
            </div>
            <label className="crm-note-label">Catatan internal Founder
              <textarea value={internalNote} onChange={(event) => setInternalNote(event.target.value)} maxLength={2000} rows={3} placeholder="Catatan tindak lanjut, keputusan, atau informasi yang perlu diminta..." />
            </label>
            <button className="primary crm-save" onClick={() => void saveLead()} disabled={saving}>
              <Save size={15} /> {saving ? "Menyimpan..." : "Simpan tindak lanjut"}
            </button>

            <div className="crm-ai-box">
              <div className="crm-ai-head"><div><span className="eyebrow">FOUNDER-CONTROLLED AI</span><h4><Bot size={17}/> Analisis dengan 4G Sales AI</h4></div><ShieldCheck size={20}/></div>
              <p>AI tidak berjalan otomatis saat permintaan masuk. Tinjau ringkasan yang sudah disamarkan di bawah, hapus informasi sensitif yang mungkin masih tertinggal, lalu jalankan hanya saat kamu menyetujui analisis.</p>
              <button className="secondary crm-prepare" onClick={() => { setAiPrompt(makeSalesPrompt(selected)); setPromptOpen((value) => !value); }}>
                <Sparkles size={15}/> {promptOpen ? "Tutup draft instruksi" : "Tinjau draft instruksi AI"}
              </button>
              {promptOpen && <>
                <textarea className="crm-ai-prompt" value={aiPrompt} onChange={(event) => setAiPrompt(event.target.value)} maxLength={4000} rows={8} aria-label="Draft instruksi AI" />
                <button className="primary crm-run" onClick={() => void runSalesAI()} disabled={runningAI || !aiPrompt.trim()}>
                  <Bot size={16}/> {runningAI ? "Mengirim ke Sales AI..." : "Jalankan 4G Sales AI"}
                </button>
              </>}
              {runNotice && <div className="crm-success"><CheckCircle2 size={15}/>{runNotice}</div>}
              <small className="crm-ai-footnote"><Clock3 size={13}/> Hasil tetap berupa draft internal. Tidak ada email, WhatsApp, quotation final, atau transaksi yang dikirim oleh tombol ini.</small>
            </div>
          </>}
        </section>
      </div>
    </div>
  );
}
