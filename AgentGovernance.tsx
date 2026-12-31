import { useEffect, useMemo, useState } from "react";
import { agents, sharedAgents } from "./agentRegistry";
import type { Agent } from "./agentRegistry";
import { supabase } from "./supabaseClient";
import { Bot, CheckCircle2, Save, Search, ShieldCheck } from "lucide-react";

type AgentConfig = {
  scope: string;
  allowed_tools: string;
  restricted_actions: string;
  approval_rules: string;
  operating_notes: string;
  provider_id?: string;
  provider_model?: string;
  configuration_status?: string;
  approval_mode?: string;
  runtime_enabled?: boolean;
};
const sharedIds = ["shared_ceo_assistant","shared_operations_manager","shared_finance_controller","shared_qa","shared_research","shared_security"];
const sharedRoles = ["Executive Assistant","Operations Manager","Finance Controller","Quality Assurance Lead","Research Analyst","Security & Compliance Lead"];
const sharedDivisions = ["Kantor Pusat","Kantor Pusat","Commercial","Technology","Knowledge","Technology"];
const sharedMissions = [
  "Mendukung prioritas Founder, briefing, dan persiapan keputusan.",
  "Mendukung koordinasi operasional dan pelaporan lintas divisi.",
  "Mendukung analisis anggaran dan kontrol finansial tanpa melakukan transaksi.",
  "Mendukung pemeriksaan kualitas, pengujian, dan pencatatan temuan.",
  "Mendukung riset, verifikasi informasi, dan rangkuman temuan.",
  "Mendukung pemeriksaan kontrol akses, keamanan, dan kepatuhan."
];
const allAgents: Agent[] = [
  ...agents,
  ...sharedAgents.map((name,index)=>({
    id:sharedIds[index],name,division:sharedDivisions[index],role:sharedRoles[index],
    mission:sharedMissions[index],status:"Blueprint" as const,
    capabilities:["Analisis internal","Dokumentasi","Koordinasi"],
    approvalRequired:["Tindakan eksternal","Akses data sensitif","Pengeluaran"]
  }))
];
const STORAGE_KEY="4g-nexora-agent-governance-v1";
const APPROVED_PILOT_AGENT_IDS=["web","media","sales"] as const;
const NON_PILOT_AGENT_IDS=allAgents.filter(agent=>!["web","media","sales"].includes(agent.id)).map(agent=>agent.id);
const CLAUDE_PREPARED_MODEL="claude-haiku-5-5";
const providerAssignments:Record<string,{provider_id:string;provider_model:string}>=Object.fromEntries(
  allAgents.map(agent=>[
    agent.id,
    APPROVED_PILOT_AGENT_IDS.includes(agent.id as typeof APPROVED_PILOT_AGENT_IDS[number])
      ?{provider_id:"gemini",provider_model:"gemini-3.5-flash-lite"}
      :{provider_id:"claude",provider_model:CLAUDE_PREPARED_MODEL}
  ])
);
const providerOptions=[
  {id:"gemini",label:"Google Gemini · Pilot"},
  {id:"claude",label:"Anthropic Claude · API berbayar"}
];
function defaultConfig(agent:Agent):AgentConfig{
  const routing=providerAssignments[agent.id]??{provider_id:"gemini",provider_model:"gemini-3.8-flash"};
  return {
    ...routing,
    scope:agent.mission,
    allowed_tools:agent.capabilities.join(", "),
    restricted_actions:"Publikasi eksternal, transaksi/pembelian, pengiriman pesan eksternal, perubahan produksi, dan akses data sensitif tanpa otorisasi.",
    approval_rules:agent.approvalRequired.join(", "),
    operating_notes:"Gunakan prinsip least privilege. Siapkan draft dan analisis terlebih dahulu; Founder mengambil keputusan akhir.",
    approval_mode:"founder_approval_required",
    runtime_enabled:false
  };
}
export default function AgentGovernance({demoMode}:{demoMode:boolean}){
  const [selectedId,setSelectedId]=useState(allAgents[0].id);
  const [query,setQuery]=useState("");
  const [configs,setConfigs]=useState<Record<string,AgentConfig>>(()=>Object.fromEntries(allAgents.map(a=>[a.id,defaultConfig(a)])));
  const [loading,setLoading]=useState(true);
  const [saving,setSaving]=useState(false);
  const [notice,setNotice]=useState("");
  const [error,setError]=useState("");
  const [activationProgress,setActivationProgress]=useState("");
  const selected=allAgents.find(a=>a.id===selectedId)??allAgents[0];
  const current=configs[selected.id]??defaultConfig(selected);
  const configuredCount=Object.values(configs).filter(c=>c.configuration_status==="prepared").length;
  const enabledCount=Object.values(configs).filter(c=>c.runtime_enabled===true).length;
  const pilotEnabledCount=APPROVED_PILOT_AGENT_IDS.filter(id=>configs[id]?.runtime_enabled===true).length;
  const outsidePilotEnabledCount=allAgents.filter(agent=>!APPROVED_PILOT_AGENT_IDS.includes(agent.id as typeof APPROVED_PILOT_AGENT_IDS[number])&&configs[agent.id]?.runtime_enabled===true).length;
  const selectedIsApprovedPilot=APPROVED_PILOT_AGENT_IDS.includes(selected.id as typeof APPROVED_PILOT_AGENT_IDS[number]);
  const claudePreparedCount=NON_PILOT_AGENT_IDS.filter(id=>configs[id]?.provider_id==="claude"&&configs[id]?.provider_model===CLAUDE_PREPARED_MODEL).length;
  const filtered=useMemo(()=>allAgents.filter(a=>(a.name+" "+a.division+" "+a.role).toLowerCase().includes(query.toLowerCase())),[query]);
  useEffect(()=>{
    let active=true;
    const base=Object.fromEntries(allAgents.map(a=>[a.id,defaultConfig(a)]));
    async function load(){
      if(demoMode){
        try{
          const raw=window.localStorage.getItem(STORAGE_KEY);
          if(raw){const saved=JSON.parse(raw) as Record<string,AgentConfig>;if(active)setConfigs({...base,...saved});}
        }catch{if(active)setError("Konfigurasi demo tidak dapat dibaca dari browser.");}
        if(active)setLoading(false);
        return;
      }
      if(!supabase){if(active)setLoading(false);return;}
      const {data, error:loadError}=await supabase.from("agent_registry").select("id, configuration, enabled");
      if(!active)return;
      if(loadError){setError("Konfigurasi agen gagal dimuat: "+loadError.message);}
      else{
        for(const row of data??[]){
          const saved=row.configuration&&typeof row.configuration==="object"?row.configuration as Partial<AgentConfig>:{};
          const existing=base[row.id]??{scope:"",allowed_tools:"",restricted_actions:"",approval_rules:"",operating_notes:""};
          base[row.id]={...existing,...saved,runtime_enabled:row.enabled===true};
        }
        setConfigs(base);
      }
      setLoading(false);
    }
    void load();
    return()=>{active=false;};
  },[demoMode]);
  function changeField(field:keyof AgentConfig,value:string){
    setConfigs(prev=>({...prev,[selected.id]:{...(prev[selected.id]??defaultConfig(selected)),[field]:value}}));
    setNotice("");
  }
  async function restrictToApprovedPilot(){
    if(demoMode||!supabase||saving||loading)return;
    const pilotIds=new Set<string>(APPROVED_PILOT_AGENT_IDS);
    const extras=allAgents.filter(agent=>!pilotIds.has(agent.id)&&configs[agent.id]?.runtime_enabled===true);
    if(extras.length===0){
      setNotice("Tidak ada izin agen di luar pilot yang perlu dicabut.");
      return;
    }
    const confirmed=window.confirm(
      "Cabut izin "+extras.length+" agen di luar pilot? Hanya 4G Web Studio AI, 4G Media Studio AI, dan 4G Sales AI yang akan tetap diizinkan. AI Runtime global dan persetujuan Founder tidak diubah."
    );
    if(!confirmed)return;
    setSaving(true);setError("");setNotice("");
    setActivationProgress("Menyiapkan pencabutan izin agen di luar pilot...");
    let revoked=0;
    try{
      for(const agent of extras){
        const current=configs[agent.id]??defaultConfig(agent);
        const updated:AgentConfig={...current,runtime_enabled:false};
        const {error:revokeError}=await supabase
          .from("agent_registry")
          .update({configuration:updated,enabled:false})
          .eq("id",agent.id)
          .eq("enabled",true);
        if(revokeError)throw new Error(agent.name+": "+revokeError.message);
        revoked++;
        setConfigs(previous=>({...previous,[agent.id]:updated}));
        setActivationProgress("Izin dicabut "+revoked+"/"+extras.length+" · "+agent.name);
      }
      setNotice(
        "Selesai. "+revoked+" izin agen di luar pilot telah dicabut. Web Studio AI, Media Studio AI, dan Sales AI tetap diizinkan. AI Runtime global tidak diubah."
      );
    }catch(err){
      const message=err instanceof Error?err.message:"Pencabutan izin tidak selesai.";
      setError(revoked>0
        ?revoked+" dari "+extras.length+" izin sudah dicabut. Sisa perubahan belum dilakukan. Segarkan halaman untuk memeriksa status terbaru. Detail: "+message
        :message+" Pastikan Anda masuk dengan akun Founder.");
    }finally{
      setActivationProgress("");
      setSaving(false);
    }
  }
  async function prepareNonPilotClaude(){
    if(demoMode||!supabase||saving||loading)return;
    if(outsidePilotEnabledCount>0){
      setError("Selesaikan dahulu Batasi ke 3 Agent Pilot. Semua 18 agen nonpilot harus berstatus OFF sebelum routing Claude disiapkan.");
      return;
    }
    const targets=allAgents.filter(agent=>NON_PILOT_AGENT_IDS.includes(agent.id));
    const pending=targets.filter(agent=>{
      const config=configs[agent.id]??defaultConfig(agent);
      return config.provider_id!=="claude"||config.provider_model!==CLAUDE_PREPARED_MODEL||config.runtime_enabled!==false;
    });
    if(pending.length===0){
      setNotice("Routing Claude sudah disiapkan untuk seluruh 18 agen nonpilot. Semua tetap OFF.");
      return;
    }
    const confirmed=window.confirm(
      "Siapkan routing "+pending.length+" agen nonpilot ke Anthropic Claude Haiku 5.5? Tindakan ini hanya menyimpan konfigurasi. Tidak ada prompt yang dikirim, API tidak dipanggil, tidak ada biaya yang ditimbulkan sekarang, dan seluruh izin agen tetap OFF. Claude API sendiri berbayar dan tidak memiliki free tier; sebelum menjalankan agen, Founder harus menyiapkan API key dan menyetujui anggaran."
    );
    if(!confirmed)return;
    setSaving(true);setError("");setNotice("");
    setActivationProgress("Menyiapkan routing Claude untuk agen nonpilot...");
    let savedCount=0;
    try{
      for(const agent of pending){
        const previous=configs[agent.id]??defaultConfig(agent);
        const updated:AgentConfig={
          ...previous,
          provider_id:"claude",
          provider_model:CLAUDE_PREPARED_MODEL,
          approval_mode:"founder_approval_required",
          runtime_enabled:false,
          configuration_status:"prepared"
        };
        const {data,error:saveError}=await supabase
          .from("agent_registry")
          .update({configuration:updated})
          .eq("id",agent.id)
          .eq("enabled",false)
          .select("id")
          .maybeSingle();
        if(saveError)throw new Error(agent.name+": "+saveError.message);
        if(!data)throw new Error(agent.name+": izin runtime belum OFF atau baris tidak ditemukan. Tidak ada perubahan pada agen ini.");
        savedCount++;
        setConfigs(previous=>({...previous,[agent.id]:updated}));
        setActivationProgress("Routing Claude disimpan "+savedCount+"/"+pending.length+" · "+agent.name);
      }
      setNotice("Selesai. "+savedCount+" agen nonpilot diarahkan ke Claude Haiku 5.5. Semua izin runtime tetap OFF. Eksekusi belum tersedia sampai Anthropic API key/model disiapkan dan Founder menyetujui anggaran. Pilot Web, Media, dan Sales tetap menggunakan Gemini.");
    }catch(err){
      const message=err instanceof Error?err.message:"Routing Claude gagal disimpan.";
      setError(savedCount>0
        ?savedCount+" dari "+pending.length+" routing berhasil disimpan. Sisanya belum diubah. Segarkan daftar untuk memeriksa status terbaru. Detail: "+message
        :message+" Pastikan Anda masuk menggunakan akun Founder.");
    }finally{
      setActivationProgress("");
      setSaving(false);
    }
  }
  async function save(){
    setError("");setNotice("");
    const agentEnabled=current.runtime_enabled===true;
    if(agentEnabled&&!selectedIsApprovedPilot){
      setError("Agen ini belum termasuk tiga pilot yang disetujui Founder. Izin runtime tidak dapat diaktifkan pada fase ini.");
      return;
    }
    setSaving(true);
    const saved:AgentConfig={...current,configuration_status:"prepared",approval_mode:"founder_approval_required",runtime_enabled:agentEnabled};
    try{
      if(demoMode){
        const next={...configs,[selected.id]:saved};
        window.localStorage.setItem(STORAGE_KEY,JSON.stringify(next));
        setConfigs(next);
      }else{
        if(!supabase)throw new Error("Koneksi database belum tersedia.");
        const {error:saveError}=await supabase.from("agent_registry").update({configuration:saved,enabled:agentEnabled}).eq("id",selected.id);
        if(saveError)throw saveError;
        setConfigs(prev=>({...prev,[selected.id]:saved}));
      }
      setNotice(agentEnabled
        ?"Konfigurasi "+selected.name+" tersimpan dan agen diizinkan untuk AI Runtime. Runtime global tetap harus diaktifkan Founder."
        :"Konfigurasi "+selected.name+" berhasil disimpan. Agen tetap nonaktif.");
    }catch(err){setError(err instanceof Error?err.message:"Konfigurasi gagal disimpan.");}
    finally{setSaving(false);}
  }
  return <div className="feature-page">
    <div className="page-intro"><span className="eyebrow">BUILD 04 · AGENT GOVERNANCE</span><h2>Agent Control Center</h2><p>Atur mandat, kemampuan yang diizinkan, batasan tindakan, serta persetujuan bagi 15 specialist agents dan 6 shared agents.</p></div>
    <div className="governance-banner"><ShieldCheck size={19}/><div><b>Approval-first governance aktif</b><span>{configuredCount}/21 konfigurasi dasar tersimpan · {enabledCount}/21 agen diizinkan untuk runtime. AI Runtime global tetap dikendalikan Founder.</span></div><strong>FOUNDER CONTROL</strong>{outsidePilotEnabledCount>0?<button type="button" className="phase-one-activate" onClick={()=>void restrictToApprovedPilot()} disabled={saving||loading||demoMode}>{saving?"Memproses...":"Batasi ke 3 Agent Pilot"}</button>:<><span className="phase-one-active">{pilotEnabledCount+"/3 PILOT AGENTS DIIZINKAN · "+outsidePilotEnabledCount+" DI LUAR PILOT"}</span><button type="button" className="phase-one-activate" onClick={()=>void prepareNonPilotClaude()} disabled={saving||loading||demoMode}>{saving?"Memproses...":"Siapkan 18 Agen ke Claude"}</button></>}</div>
    <div className="phase-one-data-policy"><ShieldCheck size={16}/><span>Kebijakan data: jangan masukkan data pelanggan yang dapat mengidentifikasi, rekam medis, nomor identitas/rekening, password, API key, atau dokumen rahasia ke model pihak ketiga. Gemini dan Claude memerlukan pengaturan provider masing-masing. Claude API berbayar; penyiapan routing tidak menjalankan API.</span></div>
    <p className="feature-footnote">Status routing nonpilot: {claudePreparedCount}/18 diarahkan ke Claude Haiku 5.5. Tombol persiapan hanya muncul setelah 18 izin nonpilot OFF; pengaktifan runtime tetap dikunci dan memerlukan persetujuan Founder.</p>
    <div className="governance-layout">
      <section className="panel governance-directory">
        <div className="panel-head"><div><span className="eyebrow">AGENT DIRECTORY</span><h3>Daftar agen</h3></div><span className="feature-count">21</span></div>
        <div className="feature-search"><Search size={15}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Cari agen atau divisi..."/></div>
        <div className="governance-list">{filtered.map(agent=><button type="button" key={agent.id} className={selected.id===agent.id?"governance-item selected":"governance-item"} onClick={()=>setSelectedId(agent.id)}><span className="governance-avatar"><Bot size={16}/></span><span className="governance-item-text"><b>{agent.name}</b><small>{agent.division} · {agent.role}</small></span><span className="governance-state">{configs[agent.id]?.configuration_status==="prepared"?"CONFIGURED":"BLUEPRINT"}</span></button>)}</div>
      </section>
      <section className="panel governance-editor">
        <div className="panel-head"><div><span className="eyebrow">AGENT CONFIGURATION</span><h3>{selected.name}</h3></div><span className="tag">RUNTIME {current.runtime_enabled===true?"ALLOWED":"OFF"}</span></div>
        <p className="governance-mission">{selected.mission}</p>
        {loading?<p className="muted">Memuat konfigurasi...</p>:<>
          <label className="feature-field"><span>Mandat dan ruang lingkup</span><textarea rows={3} value={current.scope} onChange={e=>changeField("scope",e.target.value)}/></label>
          <label className="feature-field"><span>Tools / kemampuan yang diizinkan</span><textarea rows={3} value={current.allowed_tools} onChange={e=>changeField("allowed_tools",e.target.value)}/></label>
          <label className="feature-field"><span>Batasan tindakan</span><textarea rows={3} value={current.restricted_actions} onChange={e=>changeField("restricted_actions",e.target.value)}/></label>
          <label className="feature-field"><span>Kategori yang wajib disetujui Founder</span><textarea rows={2} value={current.approval_rules} onChange={e=>changeField("approval_rules",e.target.value)}/></label>
          <label className="feature-field"><span>Provider khusus agen</span><select value={current.provider_id??"gemini"} onChange={e=>changeField("provider_id",e.target.value)}>{providerOptions.map(option=><option key={option.id} value={option.id}>{option.label}</option>)}</select></label>
          <label className="feature-field"><span>Model ID untuk agen ini</span><input value={current.provider_model??""} onChange={e=>changeField("provider_model",e.target.value)} placeholder="Contoh: gemini-3.5-flash-lite / claude-haiku-5-5"/></label>
          <p className="feature-footnote">Routing disimpan per agen. API key tetap hanya berada di Supabase Edge Function Secrets. Agen tidak akan berpindah ke provider lain otomatis.</p>
          <label className="feature-field"><span>Catatan operasional</span><textarea rows={2} value={current.operating_notes} onChange={e=>changeField("operating_notes",e.target.value)}/></label>
          <div className="runtime-setting-row"><div><b>Izinkan agen dipanggil oleh AI Runtime</b><small>{selectedIsApprovedPilot?"Pilot yang disetujui: Web Studio AI, Media Studio AI, dan Sales AI. Runtime global tetap memerlukan persetujuan terpisah dari Founder.":"Agen blueprint di luar fase pilot. Pengaktifan runtime dikunci sampai Founder menyetujui perluasan pilot."}</small></div><input type="checkbox" checked={current.runtime_enabled===true} onChange={e=>setConfigs(prev=>({...prev,[selected.id]:{...(prev[selected.id]??defaultConfig(selected)),runtime_enabled:e.target.checked}}))} disabled={saving||loading||!selectedIsApprovedPilot}/></div>
          <div className="governance-policy"><CheckCircle2 size={16}/><span>Mode persetujuan: <b>Founder approval required</b>. Tindakan sensitif tetap memerlukan keputusan Founder.</span></div>
          <div className="feature-actions"><button className="primary" onClick={()=>void save()} disabled={saving||loading}><Save size={15}/>{saving?"Menyimpan...":"Simpan konfigurasi"}</button><span className="feature-footnote">{demoMode?"Tersimpan di browser ini":"Tersimpan ke agent_registry Supabase"}</span></div>
        </>}
        {activationProgress&&<p className="feature-success">{activationProgress}</p>}
        {error&&<p className="feature-error">{error}</p>}{notice&&<p className="feature-success">{notice}</p>}
      </section>
    </div>
  </div>;
}
