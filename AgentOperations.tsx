import {useEffect,useMemo,useState} from "react";
import {supabase} from "./supabaseClient";
import {agents,sharedAgents} from "./agentRegistry";
import {Bell,BellRing,CheckCheck,Clock3,ListTodo,Play,Plus,RefreshCw,ShieldCheck,Trash2,Workflow} from "lucide-react";
type Job={id:string;title:string;channel_id:string;prompt:string;agent_ids:string[];priority:string;status:string;attempts:number;error_message:string;created_at:string;run_id:string|null};
type Note={id:string;notification_type:string;title:string;body:string;channel_id:string|null;related_run_id:string|null;is_read:boolean;created_at:string};
const sharedIds=["shared_ceo_assistant","shared_operations_manager","shared_finance_controller","shared_qa","shared_research","shared_security"];
const channels=[{id:"hq",name:"Kantor Pusat"},{id:"central",name:"Central Command"},{id:"digital",name:"Digital Studio"},{id:"technology",name:"Technology & Systems"},{id:"commercial",name:"Commercial & Sales"},{id:"ventures",name:"Business Ventures"},{id:"knowledge",name:"Knowledge & Intelligence"}];
const initialAgents=[...agents.map(a=>({id:a.id,name:a.name})),...sharedAgents.map((name,i)=>({id:sharedIds[i],name}))];
export default function AgentOperations({demoMode,founderId,onOpenChat}:{demoMode:boolean;founderId?:string;onOpenChat?:(channelId:string)=>void}){
 const [jobs,setJobs]=useState<Job[]>([]),[notes,setNotes]=useState<Note[]>([]),[agentList,setAgentList]=useState(initialAgents);
 const [title,setTitle]=useState(""),[prompt,setPrompt]=useState(""),[channelId,setChannelId]=useState("hq"),[priority,setPriority]=useState("normal"),[selected,setSelected]=useState<string[]>(["central"]);
 const [runtimeEnabled,setRuntimeEnabled]=useState(false),[providerReady,setProviderReady]=useState(false),[gmailReady,setGmailReady]=useState(false);
 const [gmailTesting,setGmailTesting]=useState(false);
 const [loading,setLoading]=useState(true),[saving,setSaving]=useState(false),[processing,setProcessing]=useState<string|null>(null),[error,setError]=useState(""),[notice,setNotice]=useState("");
 const unread=useMemo(()=>notes.filter(n=>!n.is_read).length,[notes]);
 async function refresh(){
  if(demoMode||!supabase||!founderId){setLoading(false);return}setLoading(true);setError("");
  const [q,n,s,a,h]=await Promise.all([
   supabase.from("agent_job_queue").select("id,title,channel_id,prompt,agent_ids,priority,status,attempts,error_message,created_at,run_id").order("created_at",{ascending:false}).limit(50),
   supabase.from("founder_notifications").select("id,notification_type,title,body,channel_id,related_run_id,is_read,created_at").order("created_at",{ascending:false}).limit(50),
   supabase.from("agent_runtime_settings").select("runtime_enabled").eq("id",true).maybeSingle(),
   supabase.from("agent_registry").select("id,name").order("name"),
   supabase.functions.invoke("nexora-agent-orchestrator",{body:{mode:"health"}})
  ]);
  if(q.error)setError("Antrean belum tersedia. Jalankan migrasi 007: "+q.error.message);else setJobs((q.data??[]) as Job[]);
  if(n.data)setNotes(n.data as Note[]);setRuntimeEnabled(s.data?.runtime_enabled===true);setProviderReady(h.data?.provider_ready===true);setGmailReady(h.data?.gmail_notification_ready===true);
  if(a.data?.length)setAgentList(a.data as typeof initialAgents);setLoading(false);
 }
 useEffect(()=>{
  void refresh();if(demoMode||!supabase||!founderId)return;
  const ch=supabase.channel("founder-ops-"+founderId)
   .on("postgres_changes",{event:"*",schema:"public",table:"founder_notifications",filter:"recipient_id=eq."+founderId},()=>{void refresh()})
   .on("postgres_changes",{event:"*",schema:"public",table:"agent_job_queue",filter:"created_by=eq."+founderId},()=>{void refresh()}).subscribe();
  return()=>{void supabase?.removeChannel(ch)};
 },[demoMode,founderId]);
 function toggleAgent(id:string){setSelected(p=>p.includes(id)?p.filter(x=>x!==id):p.length<3?[...p,id]:p)}
 async function enqueue(){
  if(!supabase||!founderId||demoMode)return;if(!prompt.trim()){setError("Instruksi pekerjaan wajib diisi.");return}if(selected.length<1||selected.length>3){setError("Pilih 1–3 agen.");return}
  setSaving(true);setError("");setNotice("");
  try{const {error:e}=await supabase.from("agent_job_queue").insert({title:title.trim()||prompt.trim().slice(0,120),channel_id:channelId,prompt:prompt.trim(),agent_ids:selected,priority,status:"queued",created_by:founderId});if(e)throw e;setTitle("");setPrompt("");setNotice("Tugas masuk ke antrean.");await refresh()}
  catch(e){setError(e instanceof Error?e.message:"Tugas gagal dimasukkan ke antrean.")}finally{setSaving(false)}
 }
 async function process(job:Job){
  if(!supabase||!runtimeEnabled||!providerReady)return;setProcessing(job.id);setError("");setNotice("");
  try{const {data,error:e}=await supabase.functions.invoke("nexora-agent-orchestrator",{body:{job_id:job.id}});if(e)throw new Error(e.message||"Job tidak dapat diproses.");if(data?.error)throw new Error(data.error);setNotice(data?.message||"Job selesai.");await refresh()}
  catch(e){setError(e instanceof Error?e.message:"Job gagal diproses.");await refresh()}finally{setProcessing(null)}
 }
 async function cancel(job:Job){
  if(!supabase||job.status!=="queued")return;const {error:e}=await supabase.from("agent_job_queue").update({status:"cancelled"}).eq("id",job.id).eq("status","queued");if(e)setError(e.message);else setNotice("Job dibatalkan.");await refresh()
 }
 async function markRead(note:Note){
  if(!supabase||note.is_read)return;const {error:e}=await supabase.from("founder_notifications").update({is_read:true}).eq("id",note.id);if(e)setError(e.message);else setNotes(p=>p.map(n=>n.id===note.id?{...n,is_read:true}:n))
 }
 async function testGmail(){
  if(!supabase||!founderId||demoMode||gmailTesting)return;
  setGmailTesting(true);setError("");setNotice("");
  try{
   const {data,error:e}=await supabase.functions.invoke("nexora-agent-orchestrator",{body:{mode:"test_gmail"}});
   if(e)throw new Error(e.message||"Tes Gmail gagal diproses.");
   if(data?.ok!==true)throw new Error(data?.error||"Webhook Gmail belum siap.");
   setNotice("Email uji berhasil dikirim ke akun Gmail Founder.");await refresh();
  }catch(e){setError(e instanceof Error?e.message:"Email uji gagal dikirim.")}
  finally{setGmailTesting(false)}
 }
 const label=(s:string)=>({queued:"Dalam antrean",running:"Berjalan",completed:"Selesai",failed:"Gagal",cancelled:"Dibatalkan"}[s]||s);
 return <div className="feature-page">
  <div className="page-intro"><span className="eyebrow">BUILD 09 · OPERATIONS & NOTIFICATIONS</span><h2>Agent Operations Center</h2><p>Susun pekerjaan, tinjau antrean, lalu jalankan saat Founder siap. Hasil dan kegagalan masuk ke pusat notifikasi.</p></div>
  {demoMode&&<div className="orchestrator-disclaimer"><ShieldCheck size={15}/><span>Mode demo: antrean dan notifikasi memerlukan Supabase serta migrasi 007.</span></div>}
  <div className="operations-layout">
   <section className="panel operations-compose"><div className="panel-head"><div><span className="eyebrow">NEW JOB</span><h3>Tambah pekerjaan ke antrean</h3></div><Plus size={18}/></div>
    <label className="feature-field"><span>Judul pekerjaan</span><input value={title} onChange={e=>setTitle(e.target.value)} maxLength={140} placeholder="Contoh: Analisis strategi pemasaran"/></label>
    <label className="feature-field"><span>Ruang Team Chat</span><select value={channelId} onChange={e=>setChannelId(e.target.value)}>{channels.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
    <label className="feature-field"><span>Prioritas</span><select value={priority} onChange={e=>setPriority(e.target.value)}><option value="low">Rendah</option><option value="normal">Normal</option><option value="high">Tinggi</option><option value="urgent">Mendesak</option></select></label>
    <div className="orchestrator-agent-head"><span className="eyebrow">PILIH AGEN · MAKSIMAL 3</span><small>{selected.length}/3 dipilih</small></div>
    <div className="orchestrator-agent-picker">{agentList.map(a=><label key={a.id} className={selected.includes(a.id)?"orchestrator-agent selected":"orchestrator-agent"}><input type="checkbox" checked={selected.includes(a.id)} onChange={()=>toggleAgent(a.id)} disabled={!selected.includes(a.id)&&selected.length>=3}/><span><b>{a.name}</b><small>{a.id}</small></span></label>)}</div>
    <label className="feature-field"><span>Instruksi pekerjaan</span><textarea rows={5} maxLength={4000} value={prompt} onChange={e=>setPrompt(e.target.value)} placeholder="Jelaskan pekerjaan yang perlu dilakukan agen..."/></label>
    <button className="primary operations-enqueue" onClick={()=>void enqueue()} disabled={saving||demoMode||!founderId||!prompt.trim()}><Plus size={15}/>{saving?"Menyimpan...":"Tambahkan ke antrean"}</button>
   </section>
   <section className="panel operations-queue"><div className="panel-head"><div><span className="eyebrow">JOB QUEUE</span><h3>Antrean pekerjaan</h3></div><div className="operations-head-actions"><span className="feature-count">{jobs.length}</span><button className="icon-btn" title="Segarkan" onClick={()=>void refresh()} disabled={loading}><RefreshCw size={15}/></button></div></div>
    <div className="queue-mode-note"><Workflow size={15}/><span>Proses manual oleh Founder · runtime {runtimeEnabled&&providerReady?"siap":"belum siap"}</span></div>
    {loading?<p className="muted">Memuat antrean...</p>:jobs.length===0?<div className="operations-empty"><ListTodo size={24}/><b>Belum ada pekerjaan</b><span>Tambahkan pekerjaan untuk mengisi antrean.</span></div>:<div className="operations-jobs">{jobs.map(job=><article className="operations-job" key={job.id}><div className="operations-job-main"><div className="operations-job-title"><b>{job.title}</b><span className={"run-status "+job.status}>{label(job.status)}</span></div><small>{channels.find(c=>c.id===job.channel_id)?.name||job.channel_id} · {job.agent_ids.length} agen · prioritas {job.priority}</small><p>{job.prompt}</p><small>{new Date(job.created_at).toLocaleString("id-ID")}{job.attempts>0?" · "+job.attempts+" percobaan":""}</small>{job.error_message&&<div className="queue-error">{job.error_message}</div>}</div>
     <div className="operations-job-actions">{job.status==="queued"&&<><button className="queue-run-button" onClick={()=>void process(job)} disabled={processing!==null||!runtimeEnabled||!providerReady||demoMode}><Play size={13}/>{processing===job.id?"Memproses...":"Jalankan"}</button><button className="queue-cancel-button" onClick={()=>void cancel(job)} disabled={processing!==null} title="Batalkan"><Trash2 size={13}/></button></>}{job.status==="failed"&&<span className="feature-footnote">Periksa kesalahan lalu buat job baru.</span>}</div>
    </article>)}</div>}
   </section>
  </div>
  <section className="panel gmail-notification-panel"><div className="panel-head"><div><span className="eyebrow">FOUNDER EMAIL ALERTS</span><h3>Notifikasi Gmail</h3></div><span className={gmailReady?"gmail-state ready":"gmail-state"}>{gmailReady?"TERHUBUNG":"PERLU DIATUR"}</span></div><p className="muted">Setelah webhook Gmail dihubungkan, pesan agen di grup akan dikirim ke email yang digunakan untuk login Founder. Aktivasi email menunggu dua Supabase Edge Function Secrets.</p><div className="gmail-actions"><button className="primary" onClick={()=>void testGmail()} disabled={!gmailReady||gmailTesting||demoMode||!founderId}>{gmailTesting?"Mengirim tes...":"Uji kirim Gmail"}</button><a href="https://github.com/4G-NEXORA-Group/kantor-nexora/blob/main/notifications/GMAIL_SETUP.md" target="_blank" rel="noreferrer">Buka panduan koneksi Gmail</a></div></section>
  <section className="panel operations-notifications"><div className="panel-head"><div><span className="eyebrow">FOUNDER INBOX</span><h3>Notifikasi</h3></div><div className="operations-head-actions"><span className="notification-count"><Bell size={13}/>{unread} belum dibaca</span><button className="icon-btn" onClick={()=>void refresh()} title="Segarkan"><RefreshCw size={15}/></button></div></div>
   {notes.length===0?<div className="operations-empty"><BellRing size={22}/><b>Belum ada notifikasi</b><span>Hasil proses agen akan tampil di sini.</span></div>:<div className="notification-list">{notes.map(note=><article className={note.is_read?"notification-item read":"notification-item unread"} key={note.id}><span className="notification-icon">{note.notification_type.includes("failed")?<BellRing size={16}/>:<CheckCheck size={16}/>}</span><div className="notification-copy"><b>{note.title}</b><p>{note.body}</p><small>{new Date(note.created_at).toLocaleString("id-ID")}</small></div>{note.channel_id&&<button className="notification-read" onClick={()=>{onOpenChat?.(note.channel_id!);void markRead(note)}}>Buka grup chat</button>}{!note.is_read&&<button className="notification-read" onClick={()=>void markRead(note)}>Tandai dibaca</button>}</article>)}</div>}
  </section>
  {error&&<p className="feature-error">{error}</p>}{notice&&<p className="feature-success">{notice}</p>}
  <div className="orchestrator-disclaimer"><Clock3 size={15}/><span>Antrean diproses manual. Email Gmail menunggu konfigurasi webhook. Bunyi realtime dapat diaktifkan melalui tombol speaker di bilah atas saat kantor dibuka.</span></div>
 </div>;
}
