import { useEffect, useMemo, useState } from "react";
import { agents, sharedAgents } from "./agentRegistry";
import type { Agent } from "./agentRegistry";
import { supabase } from "./supabaseClient";
import { Bot, CheckCircle2, Save, Search, ShieldCheck, SlidersHorizontal } from "lucide-react";

type AgentConfig = {
  scope: string;
  allowed_tools: string;
  restricted_actions: string;
  approval_rules: string;
  operating_notes: string;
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
function defaultConfig(agent:Agent):AgentConfig{
  return {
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
  const selected=allAgents.find(a=>a.id===selectedId)??allAgents[0];
  const current=configs[selected.id]??defaultConfig(selected);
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
          base[row.id]={...existing,...saved,runtime_enabled:false};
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
  async function save(){
    setSaving(true);setError("");setNotice("");
    const saved:AgentConfig={...current,configuration_status:"prepared",approval_mode:"founder_approval_required",runtime_enabled:false};
    try{
      if(demoMode){
        const next={...configs,[selected.id]:saved};
        window.localStorage.setItem(STORAGE_KEY,JSON.stringify(next));
        setConfigs(next);
      }else{
        if(!supabase)throw new Error("Koneksi database belum tersedia.");
        const {error:saveError}=await supabase.from("agent_registry").update({configuration:saved,enabled:false}).eq("id",selected.id);
        if(saveError)throw saveError;
        setConfigs(prev=>({...prev,[selected.id]:saved}));
      }
      setNotice("Konfigurasi "+selected.name+" berhasil disimpan. Runtime tetap nonaktif.");
    }catch(err){setError(err instanceof Error?err.message:"Konfigurasi gagal disimpan.");}
    finally{setSaving(false);}
  }
  return <div className="feature-page">
    <div className="page-intro"><span className="eyebrow">BUILD 04 · AGENT GOVERNANCE</span><h2>Agent Control Center</h2><p>Atur mandat, ruang lingkup, tools yang diizinkan, serta batas persetujuan untuk 15 specialist agents dan 6 shared agents.</p></div>
    <div className="governance-banner"><ShieldCheck size={19}/><div><b>Approval-first governance aktif</b><span>Seluruh 21 profil masih blueprint. Penyimpanan konfigurasi tidak mengaktifkan runtime, pemanggilan AI, atau tindakan eksternal.</span></div><strong>21 BLUEPRINT</strong></div>
    <div className="governance-layout">
      <section className="panel governance-directory">
        <div className="panel-head"><div><span className="eyebrow">AGENT DIRECTORY</span><h3>Daftar agen</h3></div><span className="feature-count">21</span></div>
        <div className="feature-search"><Search size={15}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Cari agen atau divisi..."/></div>
        <div className="governance-list">{filtered.map(agent=><button type="button" key={agent.id} className={selected.id===agent.id?"governance-item selected":"governance-item"} onClick={()=>setSelectedId(agent.id)}><span className="governance-avatar"><Bot size={16}/></span><span className="governance-item-text"><b>{agent.name}</b><small>{agent.division} · {agent.role}</small></span><span className="governance-state">{configs[agent.id]?.configuration_status==="prepared"?"CONFIGURED":"BLUEPRINT"}</span></button>)}</div>
      </section>
      <section className="panel governance-editor">
        <div className="panel-head"><div><span className="eyebrow">AGENT CONFIGURATION</span><h3>{selected.name}</h3></div><span className="tag">RUNTIME OFF</span></div>
        <p className="governance-mission">{selected.mission}</p>
        {loading?<p className="muted">Memuat konfigurasi...</p>:<>
          <label className="feature-field"><span>Mandat dan ruang lingkup</span><textarea rows={3} value={current.scope} onChange={e=>changeField("scope",e.target.value)}/></label>
          <label className="feature-field"><span>Tools / kemampuan yang diizinkan</span><textarea rows={3} value={current.allowed_tools} onChange={e=>changeField("allowed_tools",e.target.value)}/></label>
          <label className="feature-field"><span>Batasan tindakan</span><textarea rows={3} value={current.restricted_actions} onChange={e=>changeField("restricted_actions",e.target.value)}/></label>
          <label className="feature-field"><span>Kategori yang wajib disetujui Founder</span><textarea rows={2} value={current.approval_rules} onChange={e=>changeField("approval_rules",e.target.value)}/></label>
          <label className="feature-field"><span>Catatan operasional</span><textarea rows={2} value={current.operating_notes} onChange={e=>changeField("operating_notes",e.target.value)}/></label>
          <div className="governance-policy"><CheckCircle2 size={16}/><span>Mode persetujuan: <b>Founder approval required</b>. Runtime: <b>nonaktif</b>.</span></div>
          <div className="feature-actions"><button className="primary" onClick={()=>void save()} disabled={saving||loading}><Save size={15}/>{saving?"Menyimpan...":"Simpan konfigurasi"}</button><span className="feature-footnote">{demoMode?"Tersimpan di browser ini":"Tersimpan ke agent_registry Supabase"}</span></div>
        </>}
        {error&&<p className="feature-error">{error}</p>}{notice&&<p className="feature-success">{notice}</p>}
      </section>
    </div>
  </div>;
}
