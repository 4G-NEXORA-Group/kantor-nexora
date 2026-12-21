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
const providerAssignments:Record<string,{provider_id:string;provider_model:string}>=Object.fromEntries(
  allAgents.map(agent=>[agent.id,{provider_id:"gemini",provider_model:"gemini-3.5-flash-lite"}])
);
const providerOptions=[
  {id:"gemini",label:"Google Gemini · Free Tier"}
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
  async function activateAllAgents(){
    if(demoMode||!supabase||!founderId){
      setError("Masuk menggunakan akun Founder pada aplikasi live untuk mengaktifkan seluruh agen.");
      return;
    }
    setSaving(true);setError("");setNotice("");setActivationProgress("Memeriksa koneksi Gemini Free Tier...");
    let activated=0;
    try{
      const health=await supabase.functions.invoke("nexora-agent-orchestrator",{body:{mode:"health"}});
      const available=Array.isArray(health.data?.configured_providers)?health.data.configured_providers as string[]:[];
      if(health.error||!available.includes("gemini")){
        throw new Error("Google Gemini belum terkonfigurasi pada server. Tidak ada agen yang diaktifkan. Periksa AI Orchestrator dan secret Gemini.");
      }
      for(const agent of allAgents){
        const base=configs[agent.id]??defaultConfig(agent);
        const privacyGuardrail="Jangan meminta, menyimpan, atau mengirim password, API key, kunci privat, data kesehatan, nomor identitas/rekening, atau data pribadi pelanggan yang dapat mengidentifikasi. Minta Founder menganonimkan data sebelum diproses melalui Gemini Free Tier.";
        const saved:AgentConfig={
          ...base,
          provider_id:"gemini",
          provider_model:"gemini-3.5-flash-lite",
          restricted_actions:[base.restricted_actions,privacyGuardrail].filter(Boolean).join(" "),
          operating_notes:[base.operating_notes,privacyGuardrail].filter(Boolean).join(" "),
          configuration_status:"prepared",
          approval_mode:"founder_approval_required",
          runtime_enabled:true
        };
        const {error:activationError}=await supabase
          .from("agent_registry")
          .update({configuration:saved,enabled:true})
          .eq("id",agent.id);
        if(activationError){
          throw new Error(agent.name+": "+activationError.message);
        }
        activated++;
        setConfigs(prev=>({...prev,[agent.id]:saved}));
        setActivationProgress("Mengaktifkan "+activated+"/"+allAgents.length+" agen · "+agent.name);
      }
      setNotice("Berhasil mengaktifkan seluruh "+activated+" agen. Semua menggunakan Gemini 3.5 Flash-Lite Free Tier. Maksimal 3 agen per proses; tindakan eksternal, pengeluaran, publikasi, dan keputusan sensitif tetap memerlukan persetujuan Founder.");
      setActivationProgress("");
    }catch(err){
      const message=err instanceof Error?err.message:"Aktivasi seluruh agen gagal.";
      if(activated>0){
        setNotice(activated+"/"+allAgents.length+" agen sudah aktif. "+message+" Segarkan daftar untuk melanjutkan pemeriksaan.");
      }else{
        setError(message+" Pastikan Anda login dengan role Founder.");
      }
      setActivationProgress("");
    }finally{
      setSaving(false);
    }
  }
  async function save(){
    setSaving(true);setError("");setNotice("");
    const agentEnabled=current.runtime_enabled===true;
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
    <div className="governance-banner"><ShieldCheck size={19}/><div><b>Approval-first governance aktif</b><span>{configuredCount}/21 konfigurasi dasar tersimpan · {enabledCount}/21 agen diizinkan untuk runtime. AI Runtime global tetap dikendalikan Founder.</span></div><strong>FOUNDER CONTROL</strong>{enabledCount===allAgents.length?<span className="phase-one-active">21/21 AGEN AKTIF</span>:<button type="button" className="phase-one-activate" onClick={()=>void activateAllAgents()} disabled={saving||loading||demoMode}>{saving?"Memproses...":"Aktifkan Semua Agen · 21"}</button>}</div>
    <div className="phase-one-data-policy"><ShieldCheck size={16}/><span>Perlindungan data Free Tier: jangan masukkan data pribadi pelanggan, rekam medis, nomor identitas/rekening, password, API key, atau dokumen rahasia. Anonimkan dahulu sebelum tugas dikirim ke Gemini.</span></div>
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
          <label className="feature-field"><span>Model ID untuk agen ini</span><input value={current.provider_model??""} onChange={e=>changeField("provider_model",e.target.value)} placeholder="Contoh: gemini-3.8-flash / gpt-6-luna"/></label>
          <p className="feature-footnote">Routing disimpan per agen. API key tetap hanya berada di Supabase Edge Function Secrets. Agen tidak akan berpindah ke provider lain otomatis.</p>
          <label className="feature-field"><span>Catatan operasional</span><textarea rows={2} value={current.operating_notes} onChange={e=>changeField("operating_notes",e.target.value)}/></label>
          <div className="runtime-setting-row"><div><b>Izinkan agen dipanggil oleh AI Runtime</b><small>Aktifkan hanya untuk agen yang sudah siap. Runtime global masih memerlukan persetujuan terpisah dari Founder.</small></div><input type="checkbox" checked={current.runtime_enabled===true} onChange={e=>setConfigs(prev=>({...prev,[selected.id]:{...(prev[selected.id]??defaultConfig(selected)),runtime_enabled:e.target.checked}}))} disabled={saving||loading}/></div>
          <div className="governance-policy"><CheckCircle2 size={16}/><span>Mode persetujuan: <b>Founder approval required</b>. Tindakan sensitif tetap memerlukan keputusan Founder.</span></div>
          <div className="feature-actions"><button className="primary" onClick={()=>void save()} disabled={saving||loading}><Save size={15}/>{saving?"Menyimpan...":"Simpan konfigurasi"}</button><span className="feature-footnote">{demoMode?"Tersimpan di browser ini":"Tersimpan ke agent_registry Supabase"}</span></div>
        </>}
        {activationProgress&&<p className="feature-success">{activationProgress}</p>}
        {error&&<p className="feature-error">{error}</p>}{notice&&<p className="feature-success">{notice}</p>}
      </section>
    </div>
  </div>;
}
