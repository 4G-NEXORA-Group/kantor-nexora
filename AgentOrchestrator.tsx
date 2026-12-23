import { useEffect, useMemo, useState } from "react";
import { supabase } from "./supabaseClient";
import { agents, sharedAgents } from "./agentRegistry";
import { AlertTriangle, BrainCircuit, CheckCircle2, CircleHelp, Cpu, Play, RefreshCw, ShieldCheck, Sparkles } from "lucide-react";

type AgentOption={id:string;name:string;role_title:string;mission:string;enabled:boolean;configuration?:Record<string,unknown>};
type RunRow={id:string;channel_id:string;prompt:string;status:string;provider_model:string;response_count:number;summary:string;error_message:string;created_at:string};
const providerLabels:Record<string,string>={gemini:"Google Gemini",openai:"OpenAI / GPT",claude:"Anthropic Claude",perplexity:"Perplexity",meta:"Meta Llama (via OpenRouter)",openrouter:"OpenRouter"};
const providerIds=["gemini","openai","claude","perplexity","meta","openrouter"];
const sharedIds=["shared_ceo_assistant","shared_operations_manager","shared_finance_controller","shared_qa","shared_research","shared_security"];
const sharedRoles=["Executive Assistant","Operations Manager","Finance Controller","Quality Assurance Lead","Research Analyst","Security & Compliance Lead"];
const sharedMissions=["Mendukung prioritas Founder, briefing, dan persiapan keputusan.","Mendukung koordinasi operasional dan pelaporan lintas divisi.","Mendukung analisis anggaran dan kontrol finansial tanpa melakukan transaksi.","Mendukung pemeriksaan kualitas, pengujian, dan pencatatan temuan.","Mendukung riset, verifikasi informasi, dan rangkuman temuan.","Mendukung pemeriksaan kontrol akses, keamanan, dan kepatuhan."];
const fallbackAgents:AgentOption[]=[...agents.map(a=>({id:a.id,name:a.name,role_title:a.role,mission:a.mission,enabled:false})),...sharedAgents.map((name,i)=>({id:sharedIds[i],name,role_title:sharedRoles[i],mission:sharedMissions[i],enabled:false}))];
const channels=[{id:"hq",name:"Kantor Pusat"},{id:"central",name:"Central Command"},{id:"digital",name:"Digital Studio"},{id:"technology",name:"Technology & Systems"},{id:"commercial",name:"Commercial & Sales"},{id:"ventures",name:"Business Ventures"},{id:"knowledge",name:"Knowledge & Intelligence"}];
function shouldRunWebStudioInStages(agentIds:string[],text:string){
 return agentIds.length===1&&agentIds[0]==="web"&&text.length>=650&&text.length<=3000&&/(website|web site|sitemap|umkm|paket jasa|jasa pembuatan)/i.test(text);
}
function buildWebStudioStages(_original:string){
 const rules=[
  "Kamu 4G Web Studio AI. Buat draft internal dalam bahasa Indonesia yang praktis dan dapat diperiksa Founder.",
  "Fokus: produk jasa website UMKM Indonesia (kuliner, kafe, angkringan, restoran, toko, jasa profesional).",
  "Jangan mengarang data pasar atau menjamin penjualan. Harga dan margin adalah simulasi/asumsi yang perlu diverifikasi. Jangan melakukan publikasi, mengirim pesan, transaksi, pembayaran, atau komitmen eksternal.",
  "Jawab hanya sesuai tahap ini. Maksimal 360 token; prioritaskan tabel ringkas dan angka/asumsi yang eksplisit."
 ].join("\n");
 const stages=[
  {title:"Paket layanan dan cakupan",task:"Buat tabel 3 paket Starter, Professional, Business. Kolom: target klien, jumlah halaman, fitur inti, layanan termasuk, hasil/deliverable, batas pekerjaan. Pilih cakupan realistis; bedakan jelas."},
  {title:"Harga, biaya, dan margin",task:"Buat tabel harga rekomendasi Rupiah untuk 3 paket beserta asumsi biaya langsung, tenaga kerja, operasional, dan estimasi margin kontribusi. Tampilkan rumus dan satu contoh hitung. Tegaskan ini simulasi internal, bukan riset harga pasar."},
  {title:"Sitemap dan struktur website",task:"Buat sitemap website UMKM inti dan fungsi tiap halaman. Tambahkan struktur khusus kuliner/kafe, toko, dan jasa profesional. Sertakan navigasi, CTA WhatsApp, desain mobile-first, dan fitur yang termasuk per paket."},
  {title:"Alur pengerjaan dan maintenance",task:"Buat alur konsultasi → brief → penawaran → materi → desain → persetujuan → pengembangan → testing → revisi → serah terima. Beri estimasi durasi dan batas revisi asumtif. Buat 2–3 pilihan maintenance bulanan, cakupan dan pengecualian."},
  {title:"Tools gratis dan proposal",task:"Daftar tools gratis/opsi gratis untuk desain, domain/hosting, deploy, formulir, analitik, komunikasi, dan manajemen proyek; jelaskan batasannya. Lalu buat contoh proposal singkat yang merujuk paket/harga rekomendasi, dengan placeholder identitas calon klien."}
 ];
 return stages.map((stage,index)=>({
  title:stage.title,
  prompt:rules+"\n\nTAHAP "+(index+1)+"/5 — "+stage.title+"\n"+stage.task+"\nAkhiri dengan 2–3 hal yang perlu dikonfirmasi Founder."
 }));
}

export default function AgentOrchestrator({demoMode,founderId,founderName}:{demoMode:boolean;founderId?:string;founderName:string}){
 const [runtimeEnabled,setRuntimeEnabled]=useState(false),[providerReady,setProviderReady]=useState(false),[providerModel,setProviderModel]=useState("");
 const [provider,setProvider]=useState("gemini"),[defaultProvider,setDefaultProvider]=useState("gemini"),[configuredProviders,setConfiguredProviders]=useState<string[]>([]),[providerModels,setProviderModels]=useState<Record<string,string>>({});
 const [providerDiagnostic,setProviderDiagnostic]=useState("");
 const [providerTestBusy,setProviderTestBusy]=useState(false),[providerTestResult,setProviderTestResult]=useState(""),[providerTestError,setProviderTestError]=useState("");
 const [maximum,setMaximum]=useState(3),[agentOptions,setAgentOptions]=useState<AgentOption[]>(fallbackAgents),[selected,setSelected]=useState<string[]>([]);
 const [channelId,setChannelId]=useState("hq"),[prompt,setPrompt]=useState(""),[runs,setRuns]=useState<RunRow[]>([]);
 const [latestOutputs,setLatestOutputs]=useState<Array<{agent_id:string;agent_name:string;response:string}>>([]);
 const [loading,setLoading]=useState(true),[running,setRunning]=useState(false),[saving,setSaving]=useState(false),[error,setError]=useState(""),[notice,setNotice]=useState("");
 const selectedAgents=useMemo(()=>agentOptions.filter(a=>selected.includes(a.id)),[agentOptions,selected]);
 const enabledCount=useMemo(()=>agentOptions.filter(a=>a.enabled).length,[agentOptions]);
 const selectedRouting=useMemo(()=>selectedAgents.map(agent=>{
  const config=agent.configuration??{};
  const providerId=typeof config.provider_id==="string"&&providerIds.includes(config.provider_id)?config.provider_id:defaultProvider;
  const model=typeof config.provider_model==="string"&&config.provider_model.trim()?config.provider_model.trim():(providerModels[providerId]??"");
  return {agent,providerId,model,ready:configuredProviders.includes(providerId)&&Boolean(model)};
 }),[selectedAgents,defaultProvider,providerModels,configuredProviders]);
 const selectedProvidersReady=selectedRouting.length>0&&selectedRouting.every(route=>route.ready);

 async function refresh(){
  if(demoMode||!supabase||!founderId){setLoading(false);return}
  setLoading(true);setError("");
  const [settings,registry,history,health]=await Promise.all([
   supabase.from("agent_runtime_settings").select("runtime_enabled,max_agents_per_run").eq("id",true).maybeSingle(),
   supabase.from("agent_registry").select("id,name,role_title,mission,enabled,configuration").order("name"),
   supabase.from("agent_runs").select("id,channel_id,prompt,status,provider_model,response_count,summary,error_message,created_at").order("created_at",{ascending:false}).limit(10),
   supabase.functions.invoke("nexora-agent-orchestrator",{body:{mode:"health"}})
  ]);
  if(settings.error)setError("Migration 006 belum tersedia: "+settings.error.message);
  else if(settings.data){setRuntimeEnabled(settings.data.runtime_enabled===true);setMaximum(settings.data.max_agents_per_run??3)}
  if(registry.data?.length){
   const options=registry.data as AgentOption[];
   setAgentOptions(options);
   const limit=settings.data?.max_agents_per_run??3;
   setSelected(previous=>{
    const stillEnabled=previous.filter(id=>options.some(a=>a.id===id&&a.enabled)).slice(0,limit);
    if(stillEnabled.length)return stillEnabled;
    // Prioritize the agreed revenue pilot agent instead of alphabetical order.
    const preferredPilot=["web","media","sales"]
      .map(id=>options.find(a=>a.id===id&&a.enabled))
      .find((agent):agent is AgentOption=>Boolean(agent));
    const firstEnabled=preferredPilot||options.find(a=>a.enabled);
    return firstEnabled?[firstEnabled.id]:[];
   });
  }
  if(history.data)setRuns(history.data as RunRow[]);
  const healthMessage=health.data?.health_error||health.error?.message||"";
  const available=Array.isArray(health.data?.configured_provider_keys)?health.data.configured_provider_keys as string[]:(Array.isArray(health.data?.configured_providers)?health.data.configured_providers as string[]:[]);
  const models=(health.data?.provider_models??{}) as Record<string,string>;
  const preferred=typeof health.data?.default_provider==="string"?health.data.default_provider:"gemini";
  const preferredAgentModel=(registry.data??[]).map((a:any)=>a.configuration?.provider_id===preferred?a.configuration?.provider_model:"").find((m:any)=>typeof m==="string"&&m.trim());
  // Test the model assigned to an enabled agent first; use the secret default only as fallback.
  const effectiveTestModel=(typeof preferredAgentModel==="string"?preferredAgentModel:"")||models[preferred]||"";
  setProviderDiagnostic(typeof healthMessage==="string"?healthMessage:"");
  setConfiguredProviders(available);setProviderModels(models);setDefaultProvider(preferred);setProvider(preferred);setProviderReady(available.includes(preferred)&&Boolean(effectiveTestModel));setProviderModel(effectiveTestModel);
  if(healthMessage)setError("Pemeriksaan provider gagal: "+String(healthMessage));
  setLoading(false);
 }
 useEffect(()=>{void refresh()},[demoMode,founderId]);

 function toggleAgent(id:string){
  const target=agentOptions.find(a=>a.id===id);
  if(!target?.enabled)return;
  setSelected(previous=>previous.includes(id)?previous.filter(item=>item!==id):previous.length<maximum?[...previous,id]:previous);
 }
 async function testProvider(){
  if(!supabase||!founderId||demoMode||providerTestBusy)return;
  setProviderTestBusy(true);setProviderTestResult("");setProviderTestError("");setError("");setNotice("");
  try{
   const {data,error:invokeError}=await supabase.functions.invoke("nexora-agent-orchestrator",{body:{mode:"test_provider",provider,model:providerModel}});
   if(invokeError)throw new Error(invokeError.message||"Permintaan uji provider gagal.");
   if(data?.ok!==true)throw new Error(data?.error||"Provider belum memberikan respons yang valid.");
   setProviderTestResult("Berhasil · "+(data.provider||providerLabels[provider])+" · "+(data.model||providerModel)+" · "+String(data.test_response||"Respons diterima").slice(0,180));
  }catch(err){
   setProviderTestError(err instanceof Error?err.message:"Uji koneksi provider gagal.");
  }finally{setProviderTestBusy(false)}
 }
 async function toggleRuntime(){
  if(!supabase||!founderId||demoMode)return;
  setSaving(true);setError("");setNotice("");
  try{
   if(!runtimeEnabled){
    const health=await supabase.functions.invoke("nexora-agent-orchestrator",{body:{mode:"health"}});
    const available=Array.isArray(health.data?.configured_providers)?health.data.configured_providers as string[]:[];
    if(health.error||!available.includes(provider))throw new Error("Provider "+(providerLabels[provider]||provider)+" belum siap. Simpan API key dan nama modelnya di Supabase Edge Function Secrets terlebih dahulu. Runtime tetap nonaktif.");
    if(enabledCount===0)throw new Error("Belum ada agen yang diizinkan untuk runtime. Buka Agent Control Center dan aktifkan minimal satu agen.");
   }
   const {error:updateError}=await supabase.from("agent_runtime_settings").update({runtime_enabled:!runtimeEnabled,updated_by:founderId}).eq("id",true);
   if(updateError)throw updateError;
   setRuntimeEnabled(!runtimeEnabled);setNotice(!runtimeEnabled?"AI Runtime diaktifkan oleh Founder. Agen hanya membuat respons teks internal.":"AI Runtime dinonaktifkan.");
  }catch(err){setError(err instanceof Error?err.message:"Pengaturan runtime gagal disimpan.")}finally{setSaving(false)}
 }

 async function waitForRun(runId:string,taskTitle:string){
  if(!supabase)throw new Error("Koneksi database tidak tersedia.");
  const deadline=Date.now()+140000;
  let lastCompleted=0;
  while(Date.now()<deadline){
   await new Promise(resolve=>window.setTimeout(resolve,2800));
   const [runResult,stepResult]=await Promise.all([
    supabase.from("agent_runs").select("id,status,response_count,error_message,summary").eq("id",runId).maybeSingle(),
    supabase.from("agent_run_steps").select("agent_id,status,response_text,error_message").eq("run_id",runId).order("created_at",{ascending:true})
   ]);
   if(runResult.error)throw new Error("Status proses tidak dapat dibaca: "+runResult.error.message);
   if(stepResult.error)throw new Error("Status agen tidak dapat dibaca: "+stepResult.error.message);
   const run=runResult.data;
   if(!run)throw new Error("Run "+runId+" tidak ditemukan pada database.");
   const steps=stepResult.data||[];
   const completed=steps.filter(step=>step.status==="completed"&&typeof step.response_text==="string"&&step.response_text.trim());
   if(completed.length!==lastCompleted){
    lastCompleted=completed.length;
    setNotice(taskTitle+" — "+completed.length+"/"+selected.length+" agen berhasil; hasil tersimpan otomatis.");
   }else{
    setNotice(taskTitle+" — agen sedang bekerja di latar belakang. "+completed.length+"/"+selected.length+" selesai.");
   }
   if(run.status==="completed"||run.status==="failed")return {run,steps};
  }
  throw new Error(taskTitle+": batas pemantauan tercapai. Proses bisa tetap tercatat di riwayat; tekan Segarkan untuk memeriksa status terbaru.");
 }

 async function runAgents(){
  const text=prompt.trim();if(!text||running)return;
  if(demoMode||!supabase){setError("Hubungkan Supabase dan aktifkan Founder session untuk menjalankan agen.");return}
  if(!runtimeEnabled){setError("AI Runtime masih nonaktif. Aktifkan melalui kontrol Founder setelah provider siap.");return}
  if(selected.length<1||selected.length>maximum){setError("Aktifkan dan pilih minimal satu agen, maksimal sesuai batas proses.");return}
  if(selectedAgents.some(agent=>!agent.enabled)){setError("Pilihan berisi agen nonaktif. Muat ulang daftar agen.");return}
  const staged=shouldRunWebStudioInStages(selected,text);
  const tasks=staged?buildWebStudioStages(text):[{title:"Permintaan Founder",prompt:text}];
  setRunning(true);setError("");setNotice("");setLatestOutputs([]);
  const collected:Array<{agent_id:string;agent_name:string;response:string}>=[];
  try{
   for(let index=0;index<tasks.length;index++){
    const task=tasks[index];
    setNotice(staged?"Tahap "+(index+1)+"/"+tasks.length+": "+task.title+" — tugas diterima, agen berjalan di latar belakang.":"Mengirim instruksi ke antrean background...");
    const {data,error:invokeError}=await supabase.functions.invoke("nexora-agent-orchestrator",{
     body:{channel_id:channelId,prompt:task.prompt,agent_ids:selected,...(staged?{workflow_mode:"web_studio_staged"}:{})}
    });
    if(invokeError||data?.error||data?.ok===false)throw new Error("Tahap "+(index+1)+"/"+tasks.length+" ("+task.title+") gagal dikirim: "+(data?.error||invokeError?.message||"Orchestrator menolak permintaan."));
    if(data?.accepted!==true||typeof data?.run_id!=="string")throw new Error("Orchestrator tidak mengembalikan ID proses background yang valid.");
    const result=await waitForRun(data.run_id,staged?("Tahap "+(index+1)+"/"+tasks.length+" · "+task.title):"Proses agen");
    const completed=(result.steps||[]).filter(step=>step.status==="completed"&&typeof step.response_text==="string"&&step.response_text.trim());
    if(result.run.status!=="completed"||completed.length===0)throw new Error("Tahap "+(index+1)+"/"+tasks.length+" ("+task.title+") gagal: "+(result.run.error_message||"Tidak ada agen yang berhasil merespons."));
    for(const step of completed){
     const agent=selectedAgents.find(item=>item.id===step.agent_id);
     collected.push({
      agent_id:staged?step.agent_id+"-"+(index+1):step.agent_id,
      agent_name:staged?"4G Web Studio AI · "+task.title:(agent?.name||step.agent_id),
      response:step.response_text
     });
    }
    setLatestOutputs([...collected]);
    if(result.run.error_message)setNotice(task.title+": "+completed.length+" respons selesai; sebagian agen memiliki catatan kegagalan.");
   }
   setPrompt("");
   setNotice(staged?"Selesai: "+tasks.length+" dari "+tasks.length+" tahap Web Studio berhasil. Semua hasil tersimpan di Team Chat.":"Proses agen selesai. Hasil tersimpan sebagai draft internal di Team Chat.");
   await refresh();
  }catch(err){
   setLatestOutputs([...collected]);
   setError(err instanceof Error?err.message:"Proses agen gagal.");
   await refresh();
  }finally{setRunning(false)}
 }

 return <div className="feature-page">
  <div className="page-intro"><span className="eyebrow">BUILD 08 · AI RUNTIME & ORCHESTRATION</span><h2>4G AI Orchestrator</h2><p>Kirim satu instruksi kepada 1–3 agen yang sudah diizinkan Founder. Orchestrator menjalankan analisis teks dan menulis respons ke Team Chat.</p></div>
  <div className={runtimeEnabled&&providerReady?"orchestrator-status ready":"orchestrator-status"}><div className="orchestrator-status-icon"><Cpu size={20}/></div><div className="orchestrator-status-copy"><b>{demoMode?"Database belum dihubungkan":runtimeEnabled?"AI Runtime aktif":"AI Runtime nonaktif"}</b><span>{demoMode?"Memerlukan Supabase, Edge Function, dan provider AI.":providerDiagnostic?"Health check gagal · "+providerDiagnostic:"Routing provider dikelola terpisah untuk setiap agen. Provider default: "+(providerLabels[defaultProvider]||defaultProvider)+" · "+(providerModel||"Model diatur per agen")}</span></div><span className="orchestrator-status-tag">{providerDiagnostic?"CHECK ERROR":runtimeEnabled?"READY":"SETUP REQUIRED"}</span></div>
  <div className="orchestrator-layout">
   <section className="panel orchestrator-compose"><div className="panel-head"><div><span className="eyebrow">FOUNDER COMMAND</span><h3>Instruksi untuk agen</h3></div><BrainCircuit size={20}/></div>
    <label className="feature-field"><span>Ruang Team Chat</span><select value={channelId} onChange={e=>setChannelId(e.target.value)}>{channels.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
    <div className="orchestrator-approval-note"><ShieldCheck size={16}/><span>Provider dan Model ID ditetapkan terpisah pada setiap agen di Agent Control Center. Dropdown di bawah Runtime Control hanya untuk menguji koneksi provider, bukan mengubah rute agen.</span></div>
    <div className="orchestrator-agent-head"><span className="eyebrow">PILIH AGEN AKTIF · MAKSIMAL {maximum}</span><small>{selected.length}/{maximum} dipilih · {enabledCount} agen diizinkan</small></div>
    <div className="orchestrator-agent-picker">{agentOptions.map(agent=>{
      const config=agent.configuration??{};
      const providerId=typeof config.provider_id==="string"&&providerIds.includes(config.provider_id)?config.provider_id:defaultProvider;
      const model=typeof config.provider_model==="string"&&config.provider_model.trim()?config.provider_model.trim():(providerModels[providerId]??"");
      const ready=configuredProviders.includes(providerId)&&Boolean(model);
      return <label key={agent.id} className={selected.includes(agent.id)?"orchestrator-agent selected":agent.enabled?"orchestrator-agent":"orchestrator-agent disabled"}><input type="checkbox" checked={selected.includes(agent.id)} onChange={()=>toggleAgent(agent.id)} disabled={!agent.enabled||(!selected.includes(agent.id)&&selected.length>=maximum)}/><span><b>{agent.name}</b><small>{agent.role_title} · {providerLabels[providerId]||providerId} · {model||"Model belum diatur"}</small></span><em>{selected.includes(agent.id)?"DIPILIH":!agent.enabled?"NONAKTIF":ready?"SIAP":"PROVIDER BELUM SIAP"}</em></label>;
    })}</div>
    {enabledCount===0&&<p className="muted">Belum ada agen aktif. Aktifkan agen yang diperlukan melalui Agent Control Center; semua agen tetap tidak bisa berjalan sebelum AI Runtime diaktifkan Founder.</p>}
    <label className="feature-field"><span>Instruksi Founder</span><textarea rows={6} maxLength={4000} value={prompt} onChange={e=>setPrompt(e.target.value)} placeholder="Contoh: Analisis peluang layanan website untuk UMKM dan siapkan rekomendasi awal..."/></label>
    {shouldRunWebStudioInStages(selected,prompt.trim())&&<p className="muted">Mode Web Studio bertahap aktif: instruksi akan dipecah menjadi 5 proses singkat (paket, harga, sitemap, alur/maintenance, lalu tools/proposal). Hasil yang sudah selesai tetap tersimpan bila salah satu tahap gagal.</p>}
    {!selectedProvidersReady&&selectedRouting.length>0&&<p className="feature-error">Belum semua provider agen pilihan siap. Periksa API key dan Model ID di Agent Control Center. Agen yang belum siap tidak akan dialihkan otomatis.</p>}
    <div className="orchestrator-compose-foot"><small>{prompt.length}/4000 · Respons masuk ke ruang Team Chat.</small><button className="primary" onClick={()=>void runAgents()} disabled={running||!runtimeEnabled||!providerReady||!selectedProvidersReady||loading||!prompt.trim()||selected.length===0}><Play size={15}/>{running?"Menjalankan agen...":"Jalankan agen"}</button></div>
    {error&&<p className="feature-error">{error}</p>}{notice&&<p className="feature-success">{notice}</p>}
    <div className="orchestrator-approval-note"><ShieldCheck size={16}/><span>Mode text-only dan approval-first. Agen tidak mempunyai tools untuk transaksi, publikasi, pembayaran, pesan eksternal, atau perubahan produksi.</span></div>
   </section>
   <section className="panel orchestrator-control"><div className="panel-head"><div><span className="eyebrow">RUNTIME CONTROL</span><h3>Kontrol Founder</h3></div><button className="icon-btn" onClick={()=>void refresh()} disabled={loading}><RefreshCw size={16}/></button></div>
    <div className="runtime-setting-row"><div><b>AI Runtime</b><small>Aktifkan setelah provider dan minimal satu agen siap.</small></div><button className={runtimeEnabled?"runtime-toggle on":"runtime-toggle"} onClick={()=>void toggleRuntime()} disabled={saving||loading||demoMode||(!runtimeEnabled&&(!providerReady||enabledCount===0))} aria-label="Aktifkan atau nonaktifkan AI Runtime"><span/></button></div>
    <div className="runtime-setting-row"><div><b>Founder approval</b><small>Wajib untuk semua tindakan sensitif.</small></div><span className="runtime-required"><CheckCircle2 size={13}/> WAJIB</span></div>
    <div className="runtime-setting-row"><div><b>Batas agen per proses</b><small>Untuk menjaga biaya dan kualitas hasil.</small></div><strong>{maximum}</strong></div>
    <div className="runtime-setting-row"><div><b>Provider key</b><small>Disimpan sebagai Edge Function Secret, bukan di browser.</small></div><span className={providerReady?"runtime-required":"runtime-missing"}>{providerDiagnostic?"CHECK ERROR":providerReady?"TERSEDIA":"BELUM ADA"}</span></div>
    <div className="runtime-setting-row"><div><b>Uji koneksi AI</b><small>Memeriksa metadata model lalu mengirim satu prompt singkat. Dapat memerlukan hingga 80 detik; jangan klik berulang. Tidak menjalankan agen.</small></div><button className="primary" onClick={()=>void testProvider()} disabled={providerTestBusy||loading||demoMode||!providerReady}>{providerTestBusy?"Menguji...":"Uji koneksi "+(providerLabels[provider]||provider)}</button></div>
    {providerTestResult&&<p className="feature-success">{providerTestResult}</p>}
    {providerTestError&&<p className="feature-error">{providerTestError}</p>}
    <div className="orchestrator-help"><CircleHelp size={15}/><p>Setiap agen menggunakan rute sendiri dari Agent Control Center. Simpan API key sebagai Supabase Edge Function Secrets (GEMINI_API_KEY, OPENAI_API_KEY, ANTHROPIC_API_KEY, PERPLEXITY_API_KEY, atau OPENROUTER_API_KEY). API key tidak pernah dimasukkan ke browser. Tidak ada perpindahan otomatis antarp-provider.</p></div>
    <div className="panel-head orchestrator-history-head"><div><span className="eyebrow">EXECUTION HISTORY</span><h3>Proses terakhir</h3></div><span className="feature-count">{runs.length}</span></div>
    {loading?<p className="muted">Memuat riwayat...</p>:runs.length===0?<p className="muted">Belum ada proses agen.</p>:<div className="orchestrator-runs">{runs.map(run=><article className="orchestrator-run" key={run.id}><div><b>{run.summary||run.prompt.slice(0,90)}</b><small>{new Date(run.created_at).toLocaleString("id-ID")} · {run.response_count} respons</small></div><span className={"run-status "+run.status}>{run.status}</span></article>)}</div>}
   </section>
  </div>
  {latestOutputs.length>0&&<section className="panel orchestrator-results"><div className="panel-head"><div><span className="eyebrow">AGENT OUTPUTS</span><h3>Hasil dari {latestOutputs.length} agen</h3></div><Sparkles size={18}/></div>{latestOutputs.map(output=><article className="orchestrator-output" key={output.agent_id}><b>{output.agent_name}</b><p>{output.response}</p></article>)}<small className="feature-footnote">Respons juga disimpan ke ruang Team Chat.</small></section>}
  <div className="orchestrator-disclaimer"><AlertTriangle size={15}/><span>AI dapat keliru. Periksa hasil agen sebelum menjadi keputusan bisnis. Build 08 tidak menjalankan tindakan eksternal.</span></div>
 </div>;
}
