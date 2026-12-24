import { useEffect, useMemo, useRef, useState } from 'react';
import { agents, sharedAgents } from './agentRegistry';
import VirtualHeadquarters3D from './VirtualHeadquarters3D';
import ApprovalCenter from './ApprovalCenter';
import AgentGovernance from './AgentGovernance';
import KnowledgeBase from './KnowledgeBase';
import ExecutiveReports from './ExecutiveReports';
import TeamChat from './TeamChat';
import AgentOrchestrator from './AgentOrchestrator';
import AgentOperations from './AgentOperations';
import FinanceDashboard from './FinanceDashboard';
import SalesInbox from './SalesInbox';
import FounderLogin from './FounderLogin';
import PasswordRecovery from './PasswordRecovery';
import FounderAccessScreen from './FounderAccessScreen';
import { supabase } from './supabaseClient';
import type { Session } from '@supabase/supabase-js';
import { APPROVAL_AUDIT_STORAGE_KEY, APPROVALS_STORAGE_KEY, emptyApprovalDetails, initialApprovals } from './approvalData';
import type { ApprovalAuditEntry, ApprovalDetails, ApprovalRequest, ApprovalStatus, NewApprovalRequest } from './approvalData';
import { createWorkspaceApprovalRequest, createWorkspaceTask, loadWorkspaceData, recordWorkspaceApprovalDecision, saveWorkspaceApprovalDetails } from './workspaceRepository';
import { Activity, ArrowUpRight, BarChart3, Bell, BookOpen, Bot, BrainCircuit, Building2, CheckCircle2, ClipboardList, Command, LayoutDashboard, LockKeyhole, LogOut, MessageCircle, Plus, RefreshCw, Search, ShieldCheck, Sparkles, Users, Volume2, VolumeX, Workflow, Wallet, Inbox } from 'lucide-react';

type Task={id:string|number,title:string,division:string,priority:string,status:string};
type FounderProfile={id:string;display_name:string;role:'founder'|'admin'|'operator'|'viewer'};
const initialTasks:Task[]=[
{id:1,title:'Susun spesifikasi teknis Virtual Headquarters',division:'4G AI Systems',priority:'Tinggi',status:'Berjalan'},
{id:2,title:'Siapkan struktur layanan dan proposal website',division:'4G Web Studio AI',priority:'Sedang',status:'Menunggu'},
{id:3,title:'Buat kalender konten pengenalan 4G NEXORA',division:'4G Media Studio AI',priority:'Sedang',status:'Menunggu'}
];
function loadStoredArray<T>(key: string, fallback: T[]): T[] {
 try {
  const raw = window.localStorage.getItem(key);
  if (!raw) return fallback;
  const parsed: unknown = JSON.parse(raw);
  return Array.isArray(parsed) ? parsed as T[] : fallback;
 } catch {
  return fallback;
 }
}

function approvalIsComplete(request: ApprovalRequest) {
 const isUrl = (value: string) => {
  try { const url = new URL(value); return url.protocol === 'https:' || url.protocol === 'http:'; }
  catch { return false; }
 };
 const d = request.details;
 if (request.category === 'Publikasi eksternal') {
  return isUrl(d.draftUrl) && Boolean(d.channel.trim()) && Boolean(d.targetAudience.trim()) && Boolean(d.plannedPublishAt) && d.rightsConfirmed;
 }
 const amount = Number(d.budgetAmount.replace(/[^0-9]/g, ''));
 return Boolean(d.provider.trim()) && Number.isFinite(amount) && amount > 0 && Boolean(d.billingCycle.trim()) && Boolean(d.purpose.trim()) && isUrl(d.quotationUrl);
}

export default function App(){
 const [session,setSession]=useState<Session|null>(null);
 const [authReady,setAuthReady]=useState(!supabase);
 const [founderProfile,setFounderProfile]=useState<FounderProfile|null>(null);
 const [profileLoading,setProfileLoading]=useState(false);
 const [profileError,setProfileError]=useState<string|null>(null);
 const [passwordRecovery,setPasswordRecovery]=useState(false);
 useEffect(()=>{
  if(!supabase){setAuthReady(true);return;}
  let active=true;
  supabase.auth.getSession().then(({data,error})=>{
   if(!active)return;
   setSession(data.session);
   setAuthReady(true);
  },()=>{
   if(!active)return;
   setAuthReady(true);
  });
  const {data:{subscription}}=supabase.auth.onAuthStateChange((event,nextSession)=>{
   if(!active)return;
   if(event==='PASSWORD_RECOVERY')setPasswordRecovery(true);
   setSession(nextSession);
   if(!nextSession){setFounderProfile(null);setProfileError(null);setProfileLoading(false);}
  });
  return ()=>{active=false;subscription.unsubscribe();};
 },[]);
 useEffect(()=>{
  if(!supabase||!session?.user){setFounderProfile(null);setProfileLoading(false);return;}
  let active=true;
  setProfileLoading(true);
  supabase.from('profiles').select('id, display_name, role').eq('id',session.user.id).maybeSingle().then(({data,error})=>{
   if(!active)return;
   setFounderProfile(data as FounderProfile|null);
   setProfileError(error?.message??null);
   setProfileLoading(false);
  },()=>{
   if(!active)return;
   setFounderProfile(null);
   setProfileError('Profil dan hak akses tidak dapat diverifikasi dari database.');
   setProfileLoading(false);
  });
  return ()=>{active=false;};
 },[session?.user?.id]);
 async function signInFounder(email:string,password:string):Promise<string|null>{
  if(!supabase)return 'Konfigurasi Supabase belum tersedia.';
  const {error}=await supabase.auth.signInWithPassword({email,password});
  return error?.message??null;
 }
 async function signOutFounder(){
  if(supabase)await supabase.auth.signOut();
 }
 async function requestPasswordReset(email:string):Promise<string|null>{
  if(!supabase)return 'Konfigurasi Supabase belum tersedia.';
  const redirectTo=new URL(import.meta.env.BASE_URL,window.location.origin).toString();
  const {error}=await supabase.auth.resetPasswordForEmail(email,{redirectTo});
  return error?.message??null;
 }
 const founderAuthenticated=Boolean(supabase&&session?.user&&founderProfile?.role==='founder');
 const [tab,setTab]=useState('overview'); const [query,setQuery]=useState(''); const [selectedFloor,setSelectedFloor]=useState(1);
 const [chatRoomId,setChatRoomId]=useState('hq');
 const [alertsEnabled,setAlertsEnabled]=useState(()=>{try{return window.localStorage.getItem('4g-nexora-alerts-enabled')==='true'}catch{return false}});
 const [unreadNotifications,setUnreadNotifications]=useState(0);
 const alertAudioRef=useRef<AudioContext|null>(null);
 const [tasks,setTasks]=useState<Task[]>(supabase?[]:initialTasks);
 const [approvals,setApprovals]=useState<ApprovalRequest[]>(()=>supabase?[]:loadStoredArray(APPROVALS_STORAGE_KEY, initialApprovals));
 const [approvalHistory,setApprovalHistory]=useState<ApprovalAuditEntry[]>(()=>supabase?[]:loadStoredArray(APPROVAL_AUDIT_STORAGE_KEY, []));
 const [taskTitle,setTaskTitle]=useState(''); const [taskDivision,setTaskDivision]=useState('4G Central AI');
 const [workspaceLoading,setWorkspaceLoading]=useState(Boolean(supabase));
 const [workspaceError,setWorkspaceError]=useState<string|null>(null);
 const [notice,setNotice]=useState(supabase?'Menghubungkan ruang kerja ke database...':'Mode demo lokal — data hanya tersimpan di browser ini.');
 const demoMode=!supabase;
 function playAlert(force=false){
  if(!force&&!alertsEnabled)return;
  try{
   const AudioContextClass=window.AudioContext;if(!AudioContextClass)return;
   const context=alertAudioRef.current??new AudioContextClass();alertAudioRef.current=context;
   if(context.state==='suspended')void context.resume();
   const start=context.currentTime;
   [740,980].forEach((frequency,index)=>{
    const oscillator=context.createOscillator(),gain=context.createGain(),at=start+index*0.16;
    oscillator.type='sine';oscillator.frequency.setValueAtTime(frequency,at);
    gain.gain.setValueAtTime(0.0001,at);gain.gain.exponentialRampToValueAtTime(0.075,at+0.025);gain.gain.exponentialRampToValueAtTime(0.0001,at+0.13);
    oscillator.connect(gain);gain.connect(context.destination);oscillator.start(at);oscillator.stop(at+0.14);
   });
  }catch{/* Audio can be blocked until a Founder gesture. */}
 }
 async function refreshUnreadNotifications(){
  if(!supabase||!session?.user)return;
  const {count,error}=await supabase.from('founder_notifications').select('id',{count:'exact',head:true}).eq('recipient_id',session.user.id).eq('is_read',false);
  if(!error&&typeof count==='number')setUnreadNotifications(count);
 }
 async function toggleLiveAlerts(){
  if(alertsEnabled){setAlertsEnabled(false);try{window.localStorage.setItem('4g-nexora-alerts-enabled','false')}catch{};return}
  try{
   if(window.AudioContext){alertAudioRef.current=alertAudioRef.current??new window.AudioContext();await alertAudioRef.current.resume()}
   if('Notification' in window&&Notification.permission==='default')await Notification.requestPermission();
  }catch{/* Audio may still activate later. */}
  setAlertsEnabled(true);try{window.localStorage.setItem('4g-nexora-alerts-enabled','true')}catch{}
  playAlert(true);
 }
 useEffect(()=>{
  if(!supabase||!founderAuthenticated||!session?.user)return;
  let active=true;const founderId=session.user.id;void refreshUnreadNotifications();
  function browserAlert(title:string,body:string,room:string,tag:string,targetTab:string='chat'){
   if(!alertsEnabled||!document.hidden||!('Notification' in window)||Notification.permission!=='granted')return;
   try{
    const n=new Notification(title,{body,tag,icon:new URL(import.meta.env.BASE_URL+'brand/4g-nexora-logo.jpg',window.location.origin).toString()});
    n.onclick=()=>{window.focus();setTab(targetTab);if(targetTab==='chat')setChatRoomId(room);n.close()};
   }catch{/* Browser notifications are optional. */}
  }
  const channel=supabase.channel('founder-live-alerts-'+founderId)
   .on('postgres_changes',{event:'INSERT',schema:'public',table:'chat_messages'},payload=>{
    const message=payload.new as {id:string;channel_id:string;sender_type:string;sender_name:string;content:string};
    if(!active||message.sender_type!=='agent')return;
    playAlert();browserAlert(message.sender_name+' mengirim pesan',String(message.content||'').slice(0,180),message.channel_id,'agent-message-'+message.id);
   })
   .on('postgres_changes',{event:'INSERT',schema:'public',table:'founder_notifications',filter:'recipient_id=eq.'+founderId},payload=>{
    const note=payload.new as {id:string;notification_type:string;title:string;body:string;channel_id:string|null};
    if(!active)return;setUnreadNotifications(value=>value+1);
    if(note.notification_type!=='agent_chat_message'){playAlert();browserAlert(note.title,note.body,note.channel_id||'hq','founder-note-'+note.id,note.notification_type==='crm_inquiry_received'?'sales-inbox':'chat')}
   })
   .on('postgres_changes',{event:'UPDATE',schema:'public',table:'founder_notifications',filter:'recipient_id=eq.'+founderId},()=>{if(active)void refreshUnreadNotifications()})
   .subscribe();
  return()=>{active=false;void supabase?.removeChannel(channel)};
 },[founderAuthenticated,session?.user?.id,alertsEnabled]);
 async function refreshWorkspace(){
  if(!supabase||!session?.user)return;
  setWorkspaceLoading(true);
  setWorkspaceError(null);
  try{
   const data=await loadWorkspaceData(supabase,session.user.id);
   setTasks(data.tasks);
   setApprovals(data.approvals);
   setApprovalHistory(data.history);
   setNotice('Data tugas, persetujuan, dan riwayat berhasil disinkronkan dari database.');
  }catch(error){
   const message=error instanceof Error?error.message:'Data ruang kerja tidak dapat dimuat dari database.';
   setWorkspaceError(message);
   setNotice(message);
  }finally{setWorkspaceLoading(false);}
 }
 useEffect(()=>{if(supabase)return;try{window.localStorage.setItem(APPROVALS_STORAGE_KEY,JSON.stringify(approvals));}catch{setNotice('Penyimpanan browser tidak tersedia; perubahan approval demo hanya sementara.');}},[approvals]);
 useEffect(()=>{if(supabase)return;try{window.localStorage.setItem(APPROVAL_AUDIT_STORAGE_KEY,JSON.stringify(approvalHistory));}catch{setNotice('Riwayat audit demo tidak dapat disimpan pada browser ini.');}},[approvalHistory]);
 useEffect(()=>{if(!supabase||!founderAuthenticated)return;void refreshWorkspace();},[founderAuthenticated,session?.user?.id]);
 const filtered=useMemo(()=>agents.filter(a=>(a.name+' '+a.division+' '+a.role).toLowerCase().includes(query.toLowerCase())),[query]);
 if(supabase){
  if(passwordRecovery)return <PasswordRecovery onComplete={()=>setPasswordRecovery(false)}/>;
  if(!authReady)return <FounderAccessScreen title="Memeriksa sesi Founder" message="Menghubungkan ke layanan autentikasi dan memvalidasi sesi." loading/>;
  if(!session)return <FounderLogin onSubmit={signInFounder} onForgotPassword={requestPasswordReset}/>;
  if(profileLoading)return <FounderAccessScreen title="Memeriksa hak akses" message="Akun terautentikasi. Sistem sedang memeriksa role Founder pada database." loading email={session.user.email}/>;
  if(profileError||!founderProfile||founderProfile.role!=='founder')return <FounderAccessScreen title="Akses Founder belum diberikan" message={profileError||"Akun ini berhasil masuk, tetapi belum memiliki role Founder pada database. Minta administrator proyek menetapkan role Founder untuk akun yang benar."} email={session.user.email} onSignOut={signOutFounder}/>;
 }
 const nav: [string,string,typeof LayoutDashboard][]=[['overview','Overview',LayoutDashboard],['office','3D Virtual Office',Building2],['agents','AI Agents',Bot],['tasks','Task Manager',ClipboardList],['approvals','Approval Center',ShieldCheck],['chat','Team Chat',MessageCircle],['orchestrator','AI Orchestrator',BrainCircuit],['operations','Operations Center',Workflow],...(founderAuthenticated?[[ 'sales-inbox','Sales Inbox',Inbox] as [string,string,typeof LayoutDashboard],['finance','Finance',Wallet] as [string,string,typeof LayoutDashboard]]:[]),['knowledge','Knowledge Base',BookOpen],['reports','Executive Reports',BarChart3]];
 async function addTask(){
  if(!taskTitle.trim())return;
  const title=taskTitle.trim();
  if(supabase&&session?.user){
   try{
    const created=await createWorkspaceTask(supabase,session.user.id,title,taskDivision);
    setTasks(p=>[created,...p]);
    setTaskTitle('');
    setNotice('Tugas berhasil disimpan ke database bersama.');
   }catch(error){setNotice(error instanceof Error?error.message:'Tugas gagal disimpan.');}
   return;
  }
  setTasks(p=>[{id:Date.now(),title,division:taskDivision,priority:'Sedang',status:'Menunggu'},...p]);
  setTaskTitle('');
  setNotice('Tugas ditambahkan pada sesi demo ini.');
 }
 async function createApprovalRequest(request: NewApprovalRequest){
  if(supabase&&session?.user){
   try{
    const created=await createWorkspaceApprovalRequest(supabase,session.user.id,request);
    setApprovals(p=>[created,...p]);
    await refreshWorkspace();
    setNotice('Permintaan baru berhasil masuk ke antrean persetujuan bersama.');
   }catch(error){setNotice(error instanceof Error?error.message:'Permintaan tidak dapat dibuat.');throw error;}
   return;
  }
  const createdAt=new Date().toISOString();
  const created:ApprovalRequest={
   id:'APR-'+Date.now(),title:request.title,category:request.category,owner:request.owner,
   status:'Menunggu',risk:request.risk,summary:request.summary,requestedAt:createdAt,
   details:{...emptyApprovalDetails}
  };
  setApprovals(p=>[created,...p]);
  setApprovalHistory(p=>[{id:'AUD-'+Date.now(),approvalId:created.id,approvalTitle:created.title,action:'Permintaan dibuat (demo)',note:'Permintaan baru dimasukkan ke antrean demo.',actor:'Founder (demo)',createdAt},...p]);
  setNotice('Permintaan baru ditambahkan ke antrean demo.');
 }
 async function saveApprovalDetails(id: string, details: ApprovalDetails){
  const request=approvals.find(item=>item.id===id);
  if(!request||request.status!=='Menunggu')return;
  if(supabase){
   try{
    await saveWorkspaceApprovalDetails(supabase,id,details);
    await refreshWorkspace();
    setNotice('Detail permintaan disimpan ke database bersama dan masuk ke riwayat audit.');
   }catch(error){setNotice(error instanceof Error?error.message:'Detail persetujuan gagal disimpan.');throw error;}
   return;
  }
  setApprovals(p=>p.map(item=>item.id===id?{...item,details:{...details}}:item));
  setApprovalHistory(p=>[...p,{id:'AUD-'+Date.now(),approvalId:id,approvalTitle:request.title,action:'Detail permintaan diperbarui (demo)',note:'Rincian ditinjau dan disimpan pada browser ini.',actor:'Founder (demo)',createdAt:new Date().toISOString()}]);
  setNotice('Detail permintaan dan catatan audit disimpan pada browser ini.');
 }
 async function decideApproval(id: string, status: ApprovalStatus, note: string){
  const request=approvals.find(item=>item.id===id);
  if(!request||request.status!=='Menunggu')return;
  if(status.startsWith('Disetujui')&&!approvalIsComplete(request))return;
  if(status.startsWith('Ditolak')&&note.trim().length<10)return;
  if(supabase&&session?.user){
   try{
    const decision=status.startsWith('Disetujui')?'approved':'rejected';
    await recordWorkspaceApprovalDecision(supabase,session.user.id,id,decision,note.trim());
    await refreshWorkspace();
    setNotice('Keputusan Founder berhasil dicatat di database dan audit trail. Tidak ada tindakan eksternal yang dijalankan.');
   }catch(error){setNotice(error instanceof Error?error.message:'Keputusan gagal dicatat.');throw error;}
   return;
  }
  const decidedAt=new Date().toISOString();
  setApprovals(p=>p.map(item=>item.id===id?{...item,status,decisionNote:note,decidedAt}:item));
  setApprovalHistory(p=>[...p,{id:'AUD-'+Date.now(),approvalId:id,approvalTitle:request.title,action:status,note:note||'Tidak ada catatan tambahan.',actor:'Founder (demo)',createdAt:decidedAt}]);
  setNotice('Keputusan simulasi dan riwayat audit diperbarui. Tidak ada tindakan eksternal yang dijalankan.');
 }
 return <div className="app-shell">
  <aside className="sidebar"><div className="brand"><img className="brand-logo" src={import.meta.env.BASE_URL+"brand/4g-nexora-logo.jpg"} alt="Logo 4G Group"/><div><b>NEXORA GROUP</b><small>VIRTUAL HEADQUARTERS</small></div></div>
   <div className="workspace"><span className="eyebrow">WORKSPACE</span><div className="workspace-card"><Building2 size={18}/><div><b>4G Group</b><small>Founder workspace</small></div><span className="online"/></div></div>
   <span className="eyebrow nav-label">MANAGEMENT</span><nav>{nav.map(([id,label,Icon]:any)=><button key={id as string} className={tab===id?'nav-item active':'nav-item'} onClick={()=>setTab(id as string)}><Icon size={18}/>{label as string}{id==='approvals'&&approvals.filter(a=>a.status==='Menunggu').length>0&&<em>{approvals.filter(a=>a.status==='Menunggu').length}</em>}</button>)}</nav>
   <div className="sidebar-bottom"><div className="security-note"><LockKeyhole size={17}/><div><b>Approval-first mode</b><small>Agent tidak boleh menjalankan tindakan sensitif tanpa persetujuan Founder.</small></div></div><div className="profile"><div className="avatar">FR</div><div><b>Founder / CEO</b><small>4G NEXORA GROUP</small></div></div></div>
  </aside>
  <main className="main"><header className="topbar"><div><span className="crumb">4G GROUP / HQ</span><h1>{nav.find(n=>n[0]===tab)?.[1]||'Virtual Headquarters'}</h1></div><div className="top-actions"><span className="mode"><span/> {founderAuthenticated?'FOUNDER SECURE SESSION':'DEMO MODE'}</span>{founderAuthenticated&&<><button className={alertsEnabled?"icon-btn live-alert-toggle enabled":"icon-btn live-alert-toggle"} title={alertsEnabled?"Nonaktifkan bunyi notifikasi":"Aktifkan bunyi notifikasi"} aria-label={alertsEnabled?"Nonaktifkan bunyi notifikasi":"Aktifkan bunyi notifikasi"} onClick={()=>void toggleLiveAlerts()}>{alertsEnabled?<Volume2 size={18}/>:<VolumeX size={18}/>}</button><button className="icon-btn notification-inbox-button" title="Buka notifikasi Founder" aria-label="Buka notifikasi Founder" onClick={()=>setTab("operations")}><Bell size={18}/>{unreadNotifications>0&&<em>{unreadNotifications>99?"99+":unreadNotifications}</em>}</button></>}{supabase&&<button className="icon-btn" title="Segarkan data" aria-label="Segarkan data" disabled={workspaceLoading} onClick={()=>void refreshWorkspace()}><RefreshCw size={17}/></button>}<button className="icon-btn" title="Command"><Command size={18}/></button>{founderAuthenticated&&<><span className="auth-user-label">{founderProfile?.display_name||session?.user.email}</span><button className="auth-logout" onClick={signOutFounder} title="Keluar"><LogOut size={15}/> Keluar</button></>}<div className="avatar">FR</div></div></header>
  <div className="content">
  {tab==='overview'&&<><section className="hero"><div className="hero-copy"><span className="hero-kicker"><Sparkles size={14}/> AI-POWERED BUSINESS ECOSYSTEM</span><h2>Satu pusat kendali.<br/><i>Seluruh bisnis 4G.</i></h2><p>Kelola divisi, pantau pekerjaan, dan kendalikan persetujuan dari satu Virtual Headquarters.</p><button className="primary" onClick={()=>setTab('office')}>Jelajahi Kantor 3D <ArrowUpRight size={16}/></button></div><div className="hero-orbit"><div className="orbit orbit-one"/><div className="orbit orbit-two"/><div className="orbit-core">4G<span>AI</span></div><div className="orbit-node node-a"><Bot/></div><div className="orbit-node node-b"><Activity/></div><div className="orbit-node node-c"><ShieldCheck/></div></div></section>
   <div className="stat-grid"><Stat icon={<Bot/>} label="Specialist Agents" value="15" sub="Blueprint terdaftar"/><Stat icon={<Users/>} label="Shared Agents" value="06" sub="Peran lintas divisi"/><Stat icon={<ClipboardList/>} label="Active Tasks" value={String(tasks.length).padStart(2,'0')} sub={demoMode?'Data demo lokal':'Database bersama'}/><Stat icon={<ShieldCheck/>} label="Pending Approvals" value={String(approvals.filter(a=>a.status==='Menunggu').length).padStart(2,'0')} sub="Menunggu Founder"/></div>
   <div className="section-heading"><div><span className="eyebrow">ORGANIZATION</span><h3>Ekosistem 4G NEXORA</h3></div><button className="text-btn" onClick={()=>setTab('agents')}>Lihat semua agent <ArrowUpRight size={15}/></button></div>
   <div className="division-grid">{['Kantor Pusat','Digital Services','Technology','Commercial','Product','Knowledge','Business Ventures'].map((d,i)=><div className="division-card" key={d}><div className="division-icon">{[<Building2/>,<Sparkles/>,<Command/>,<Users/>,<Activity/>,<ClipboardList/>,<ArrowUpRight/>][i]}</div><b>{d}</b><small>{agents.filter(a=>a.division===d).length} specialist agents</small></div>)}</div>
   <div className="lower-grid"><section className="panel"><div className="panel-head"><div><span className="eyebrow">WORKFLOW</span><h3>Task terbaru</h3></div><button className="text-btn" onClick={()=>setTab('tasks')}>Kelola <ArrowUpRight size={14}/></button></div>{tasks.slice(0,3).map(t=><TaskRow key={t.id} task={t}/>)}</section><section className="panel"><div className="panel-head"><div><span className="eyebrow">GOVERNANCE</span><h3>Approval diperlukan</h3></div><button className="text-btn" onClick={()=>setTab('approvals')}>Buka <ArrowUpRight size={14}/></button></div>{approvals.filter(a=>a.status==='Menunggu').map(a=><div className="approval-mini" key={a.id}><span className="approval-dot"/><div><b>{a.title}</b><small>{a.owner} · {a.category}</small></div></div>)}{approvals.every(a=>a.status!=='Menunggu')&&<p className="muted">Tidak ada persetujuan tertunda.</p>}</section></div>
  </>}
  {tab==='office'&&<><div className="page-intro"><span className="eyebrow">VIRTUAL HEADQUARTERS · 3D</span><h2>Kantor digital 4G NEXORA GROUP</h2><p>Jelajahi gedung enam lantai, ruang kerja setiap divisi, dan penempatan 15 specialist agents serta 6 shared agents.</p></div><VirtualHeadquarters3D agents={agents} sharedAgents={sharedAgents} selectedFloor={selectedFloor} onSelectFloor={setSelectedFloor}/></>}
  {tab==='agents'&&<AgentGovernance demoMode={demoMode}/>}
  {tab==='tasks'&&<><div className="page-intro"><span className="eyebrow">OPERATIONS</span><h2>Task Manager</h2><p>{demoMode?'Daftar demo tersimpan sementara pada browser ini.':'Daftar tugas berasal dari database bersama dan dapat dibuka dari perangkat yang memiliki akses Founder.'}</p></div><section className="panel create-task"><div><span className="eyebrow">CREATE TASK</span><h3>Buat tugas baru</h3></div><div className="task-form"><input value={taskTitle} onChange={e=>setTaskTitle(e.target.value)} placeholder="Contoh: Susun proposal layanan website"/><select value={taskDivision} onChange={e=>setTaskDivision(e.target.value)}>{agents.map(a=><option key={a.id}>{a.name}</option>)}</select><button className="primary" onClick={addTask}><Plus size={16}/> Tambah tugas</button></div></section><section className="panel"><div className="panel-head"><div><span className="eyebrow">TASK BOARD</span><h3>{tasks.length} tugas terdaftar</h3></div></div>{workspaceLoading&&<p className="muted">Memuat tugas...</p>}{workspaceError&&<p className="muted">{workspaceError}</p>}{!workspaceLoading&&tasks.length===0&&<p className="muted">Belum ada tugas. Buat tugas pertama untuk mulai mengisi papan kerja.</p>}{tasks.map(t=><TaskRow key={t.id} task={t}/>)}</section></>}
  {tab==='approvals'&&<ApprovalCenter approvals={approvals} history={approvalHistory} demoMode={demoMode} loading={workspaceLoading} onSaveDetails={saveApprovalDetails} onDecision={decideApproval} onCreateRequest={createApprovalRequest}/>}
  {tab==='chat'&&<TeamChat demoMode={demoMode} founderId={session?.user.id} founderName={founderProfile?.display_name||'Founder / CEO'} roomId={chatRoomId} onRoomChange={setChatRoomId}/>}
  {tab==='orchestrator'&&<AgentOrchestrator demoMode={demoMode} founderId={session?.user.id} founderName={founderProfile?.display_name||'Founder / CEO'}/>}
  {tab==='operations'&&<AgentOperations demoMode={demoMode} founderId={session?.user.id} onOpenChat={(room)=>{setChatRoomId(room);setTab('chat')}}/>}
  {tab==='sales-inbox'&&founderAuthenticated&&<SalesInbox founderId={session?.user.id}/>}
  {tab==='knowledge'&&<KnowledgeBase demoMode={demoMode} founderId={session?.user.id}/>}
  {tab==='finance'&&<FinanceDashboard demoMode={demoMode} founderId={session?.user.id}/>}
  {tab==='reports'&&<ExecutiveReports tasks={tasks} approvals={approvals}/>}
  <footer>© 2026 4G NEXORA GROUP <span>FOUNDER-LED · APPROVAL-FIRST · AI-ASSISTED</span></footer>
  </div></main><div className="toast"><span className="toast-dot"/>{notice}</div></div>
}
function Stat({icon,label,value,sub}:any){return <div className="stat-card"><div className="stat-icon">{icon}</div><div><span>{label}</span><strong>{value}</strong><small>{sub}</small></div></div>}
function TaskRow({task}:any){return <div className="task-row"><div className="task-bullet"/><div className="task-info"><b>{task.title}</b><small>{task.division}</small></div><span className={task.status==='Berjalan'?'status progress':'status pending'}>{task.status}</span><span className="priority">{task.priority}</span></div>}
