import { useEffect, useMemo, useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import { supabase } from "./supabaseClient";
import { agents, sharedAgents } from "./agentRegistry";
import { Building2, Bot, CheckCheck, CircleHelp, LockKeyhole, MessageCircle, Send, ShieldCheck, Users, Volume2, VolumeX } from "lucide-react";

type ChatRoom={id:string;name:string;description:string;members:string[]};
type ChatMessage={id:string;channel_id:string;sender_type:"founder"|"agent"|"system";sender_id:string|null;sender_name:string;content:string;created_at:string};
const STORAGE_KEY="4g-nexora-team-chat-v1";
const rooms:ChatRoom[]=[
{id:"hq",name:"Kantor Pusat",description:"Ruang koordinasi utama CEO dan seluruh divisi 4G NEXORA Group.",members:[agents[0].name,...sharedAgents,...agents.slice(1).map(a=>a.name)]},
{id:"central",name:"Central Command",description:"Koordinasi Founder, 4G Central AI, dan fungsi eksekutif bersama.",members:[agents[0].name,...sharedAgents.slice(0,2),sharedAgents[4]]},
{id:"digital",name:"Digital Studio",description:"Kolaborasi layanan website, media, dan solusi digital.",members:["4G Web Studio AI","4G Media Studio AI","4G Student Digital Solutions"]},
{id:"technology",name:"Technology & Systems",description:"Koordinasi engineering, automasi, cloud, QA, dan keamanan sistem.",members:["4G Automation AI","4G AI Systems","4G Cloud AI",sharedAgents[3],sharedAgents[5]]},
{id:"commercial",name:"Commercial & Sales",description:"Diskusi prospek, penawaran, konsultasi bisnis, dan perdagangan digital.",members:["4G Sales AI","4G Business Solutions","4G Digital Commerce Solutions",sharedAgents[2]]},
{id:"ventures",name:"Business Ventures",description:"Ruang kerja unit SaaS, properti, F&B, dan mobilitas.",members:["4G SaaS","4G Property","4G F&B","4G Ride & Travel"]},
{id:"knowledge",name:"Knowledge & Intelligence",description:"Dokumentasi, academy, riset, quality assurance, dan kepatuhan.",members:["4G Academy AI",sharedAgents[4],sharedAgents[3],sharedAgents[5]]}
];
function readLocal():ChatMessage[]{try{const raw=window.localStorage.getItem(STORAGE_KEY);const value:unknown=raw?JSON.parse(raw):[];return Array.isArray(value)?value as ChatMessage[]:[]}catch{return[]}}
function timeLabel(value:string){return new Date(value).toLocaleTimeString("id-ID",{hour:"2-digit",minute:"2-digit"})}
function dayLabel(value:string){return new Date(value).toLocaleDateString("id-ID",{weekday:"long",day:"numeric",month:"long",year:"numeric"})}
function dayKey(value:string){return new Date(value).toLocaleDateString("en-CA")}
function unique(items:ChatMessage[]){const seen=new Set<string>();return items.filter(item=>{if(seen.has(item.id))return false;seen.add(item.id);return true})}

export default function TeamChat({demoMode,founderId,founderName,roomId,onRoomChange}:{demoMode:boolean;founderId?:string;founderName:string;roomId:string;onRoomChange:(id:string)=>void}){
 const [messages,setMessages]=useState<ChatMessage[]>([]),[draft,setDraft]=useState("");
 const [loading,setLoading]=useState(true),[sending,setSending]=useState(false),[error,setError]=useState(""),[notice,setNotice]=useState(""),[showMembers,setShowMembers]=useState(false);
 const [pilotStatuses,setPilotStatuses]=useState<Record<string,"tested"|"ready"|"blueprint">>({});
 const [runtimeActive,setRuntimeActive]=useState(false);
 const messageAreaRef=useRef<HTMLDivElement|null>(null);
 const notificationSoundEnabledRef=useRef(false);
 const notificationAudioRef=useRef<AudioContext|null>(null);
 const notifiedMessageIdsRef=useRef<Set<string>>(new Set());
 const [notificationSoundEnabled,setNotificationSoundEnabled]=useState(false);
 useEffect(()=>{notificationSoundEnabledRef.current=notificationSoundEnabled},[notificationSoundEnabled]);
 function playIncomingNotification(){
  const audio=notificationAudioRef.current;
  if(!notificationSoundEnabledRef.current||!audio||audio.state!=="running")return;
  const start=audio.currentTime;
  [659.25,880].forEach((frequency,index)=>{
   const oscillator=audio.createOscillator(),gain=audio.createGain(),noteStart=start+index*0.13;
   oscillator.type="sine";oscillator.frequency.setValueAtTime(frequency,noteStart);
   gain.gain.setValueAtTime(0.0001,noteStart);gain.gain.exponentialRampToValueAtTime(0.12,noteStart+0.015);gain.gain.exponentialRampToValueAtTime(0.0001,noteStart+0.16);
   oscillator.connect(gain);gain.connect(audio.destination);oscillator.start(noteStart);oscillator.stop(noteStart+0.17);
  });
 }
 async function toggleNotificationSound(){
  if(notificationSoundEnabledRef.current){notificationSoundEnabledRef.current=false;setNotificationSoundEnabled(false);setNotice("Suara notifikasi dimatikan.");return;}
  try{
   if(typeof window.AudioContext!=="function")throw new Error("Browser ini belum mendukung suara notifikasi.");
   const audio=notificationAudioRef.current??new window.AudioContext();notificationAudioRef.current=audio;
   if(audio.state!=="running")await audio.resume();
   notificationSoundEnabledRef.current=true;setNotificationSoundEnabled(true);setNotice("Suara notifikasi pesan agen aktif di perangkat ini.");playIncomingNotification();
  }catch(error){setNotice(error instanceof Error?error.message:"Suara notifikasi belum dapat diaktifkan.");}
 }
 const room=useMemo(()=>rooms.find(r=>r.id===roomId)??rooms[0],[roomId]);
 const members=useMemo(()=>room.members.filter(name=>name!=="Founder / CEO"),[room]);
 useEffect(()=>{
  let active=true;setMessages([]);setLoading(true);setError("");setNotice("");
  async function load(){
   if(demoMode){if(active){setMessages(readLocal().filter(m=>m.channel_id===roomId));setLoading(false)}return}
   if(!supabase){if(active){setError("Koneksi database belum tersedia.");setLoading(false)}return}
   const {data,error:loadError}=await supabase.from("chat_messages").select("id,channel_id,sender_type,sender_id,sender_name,content,created_at").eq("channel_id",roomId).order("created_at",{ascending:true}).limit(500);
   if(!active)return;if(loadError){setError("Pesan tidak dapat dimuat: "+loadError.message);setLoading(false);return}
   setMessages((data??[]) as ChatMessage[]);setLoading(false);
  }
  void load();
  if(demoMode||!supabase)return()=>{active=false};
  const channel=supabase.channel("nexora-chat-"+roomId).on("postgres_changes",{event:"INSERT",schema:"public",table:"chat_messages",filter:"channel_id=eq."+roomId},payload=>{
   if(active){
     const incoming=payload.new as ChatMessage;
     if(incoming.sender_type==="agent"&&!notifiedMessageIdsRef.current.has(incoming.id)){
      notifiedMessageIdsRef.current.add(incoming.id);
      playIncomingNotification();
     }
     setMessages(prev=>unique([...prev,incoming]));
    }
  }).subscribe();
  return()=>{active=false;void supabase?.removeChannel(channel)};
 },[demoMode,roomId]);
 useEffect(()=>{
  let active=true;
  async function loadPilotStatus(){
   if(demoMode||!supabase){if(active){setPilotStatuses({});setRuntimeActive(false)}return}
   const [registryResult,settingsResult,stepsResult]=await Promise.all([
    supabase.from("agent_registry").select("id,name,enabled").in("id",["web","media","sales"]),
    supabase.from("agent_runtime_settings").select("runtime_enabled").eq("id",true).maybeSingle(),
    supabase.from("agent_run_steps").select("agent_id,status,response_text").in("agent_id",["web","media","sales"]).eq("status","completed").order("created_at",{ascending:false}).limit(30)
   ]);
   if(!active)return;
   const runtimeOk=!settingsResult.error&&settingsResult.data?.runtime_enabled===true;
   setRuntimeActive(runtimeOk);
   const successful=new Set((stepsResult.data??[]).filter(step=>typeof step.response_text==="string"&&step.response_text.trim().length>0).map(step=>step.agent_id));
   const statuses:Record<string,"tested"|"ready"|"blueprint">={};
   for(const agent of registryResult.data??[]){
    statuses[agent.name]=agent.enabled&&runtimeOk?(successful.has(agent.id)?"tested":"ready"):"blueprint";
   }
   setPilotStatuses(statuses);
  }
  void loadPilotStatus();
  return()=>{active=false};
 },[demoMode]);
 useEffect(()=>{const area=messageAreaRef.current;if(!area)return;area.scrollTo({top:area.scrollHeight,behavior:"smooth"});},[messages,roomId]);
 async function send(){
  const content=draft.trim();if(!content||sending)return;
  if(content.length>4000){setError("Pesan maksimal 4.000 karakter.");return}
  setSending(true);setError("");setNotice("");
  try{
   if(demoMode){
    const msg:ChatMessage={id:"local-"+Date.now()+"-"+Math.random().toString(36).slice(2,7),channel_id:roomId,sender_type:"founder",sender_id:"demo-founder",sender_name:founderName||"Founder / CEO",content,created_at:new Date().toISOString()};
    window.localStorage.setItem(STORAGE_KEY,JSON.stringify([...readLocal(),msg]));setMessages(prev=>unique([...prev,msg]));setDraft("");setNotice("Pesan tersimpan di browser ini; mode demo tidak tersinkron ke perangkat lain.");
   }else{
    if(!supabase||!founderId)throw new Error("Sesi Founder tidak ditemukan. Masuk kembali ke workspace.");
    const {data,error:sendError}=await supabase.from("chat_messages").insert({channel_id:roomId,sender_type:"founder",sender_id:founderId,sender_name:founderName||"Founder / CEO",content}).select("id,channel_id,sender_type,sender_id,sender_name,content,created_at").single();
    if(sendError)throw sendError;if(data)setMessages(prev=>unique([...prev,data as ChatMessage]));setDraft("");setNotice("Pesan tersimpan di ruang komunikasi perusahaan.");
   }
  }catch(err){setError(err instanceof Error?err.message:"Pesan gagal dikirim.")}finally{setSending(false)}
 }
 function keyDown(event:KeyboardEvent<HTMLTextAreaElement>){if(event.key==="Enter"&&!event.shiftKey){event.preventDefault();void send()}}
 const groups=useMemo(()=>{
  const result:{day:string;messages:ChatMessage[]}[]=[];
  for(const message of messages){const day=dayKey(message.created_at);let group=result[result.length-1];if(!group||group.day!==day){group={day,messages:[]};result.push(group)}group.messages.push(message)}
  return result;
 },[messages]);
 return <div className="feature-page">
  <div className="page-intro"><span className="eyebrow">BUILD 07 · INTERNAL COMMUNICATION</span><h2>NEXORA Team Chat</h2><p>Ruang percakapan internal CEO dan seluruh divisi. Satu pusat koordinasi dengan beberapa ruang diskusi khusus.</p></div>
  <div className="chat-security-note"><LockKeyhole size={17}/><div><b>{demoMode?"DEMO MODE · LOCAL BROWSER":"PRIVATE FOUNDER WORKSPACE"}</b><span>{demoMode?"Pesan demo tersimpan di browser ini dan belum dilindungi login/database. Jangan kirim informasi rahasia. Setelah Supabase dan migrasi 005 aktif, akses chat dibatasi untuk Founder.":"Pesan hanya dapat dibaca akun Founder yang berwenang melalui database dengan Row Level Security. Riwayat tidak dikirim ke WhatsApp atau platform eksternal."}</span></div><span className="chat-storage-label">{demoMode?"LOCAL DEMO":"SUPABASE"}</span></div>
  <div className="chat-app">
   <aside className="chat-rooms"><div className="chat-rooms-head"><div><span className="eyebrow">YOUR WORKSPACE</span><h3>Ruang chat</h3></div><span className="chat-room-total">{rooms.length}</span></div>
    <div className="chat-room-list">{rooms.map((r,i)=><button key={r.id} type="button" className={roomId===r.id?"chat-room active":"chat-room"} onClick={()=>onRoomChange(r.id)}><span className={"chat-room-avatar tone-"+i}>{r.id==="hq"?<Building2 size={18}/>:<MessageCircle size={17}/>}</span><span className="chat-room-copy"><b>{r.name}</b><small>{r.members.length} anggota terdaftar</small></span>{roomId===r.id&&<span className="chat-room-active-dot"/>}</button>)}</div>
    <div className="chat-room-foot"><ShieldCheck size={15}/><span>{demoMode?"Demo lokal · belum untuk data rahasia":"Akses diatur oleh kebijakan Founder"}</span></div>
   </aside>
   <section className="chat-main">
    <header className="chat-header"><div className="chat-header-avatar"><Users size={18}/></div><div className="chat-header-copy"><b>{room.name}</b><small>{room.description}</small></div><div className="chat-header-actions"><button type="button" className="chat-sound-toggle" aria-label={notificationSoundEnabled?"Matikan suara notifikasi":"Aktifkan suara notifikasi"} aria-pressed={notificationSoundEnabled} title={notificationSoundEnabled?"Suara notifikasi aktif":"Aktifkan suara notifikasi"} onClick={()=>void toggleNotificationSound()}>{notificationSoundEnabled?<Volume2 size={15}/>:<VolumeX size={15}/>}<span>Suara</span></button><button className="chat-members-toggle" onClick={()=>setShowMembers(v=>!v)}><Users size={15}/><span>{room.members.length}</span></button></div></header>
    <div className="chat-message-area" ref={messageAreaRef}>
     <div className="chat-room-welcome"><span className="chat-welcome-icon"><MessageCircle size={19}/></span><b>{room.name}</b><p>{room.description}</p><small>Ruang privat internal · {room.members.length} profil anggota</small></div>
     {loading&&<p className="chat-state">Memuat percakapan...</p>}{error&&<p className="chat-error">{error}</p>}
     {!loading&&messages.length===0&&!error&&<div className="chat-empty"><MessageCircle size={24}/><b>Belum ada pesan di ruang ini</b><span>Kirim pesan pertama untuk memulai diskusi dengan tim.</span></div>}
     {groups.map(group=><div className="chat-day-group" key={group.day}><div className="chat-day-divider"><span>{dayLabel(group.messages[0].created_at)}</span></div>
      {group.messages.map(message=>{const own=message.sender_type==="founder"&&(demoMode||message.sender_id===founderId);const agent=message.sender_type==="agent";return <div className={own?"chat-message-row own":"chat-message-row"} key={message.id}>{!own&&<span className={agent?"chat-message-avatar agent":"chat-message-avatar"}>{agent?<Bot size={15}/>:<Users size={14}/>}</span>}<article className={own?"chat-bubble own":"chat-bubble"}><div className="chat-bubble-meta"><b>{message.sender_name}</b>{agent&&<span>AGENT</span>}{message.sender_type==="system"&&<span>SYSTEM</span>}</div><p>{message.content}</p><small>{timeLabel(message.created_at)} {own&&<CheckCheck size={12}/>}</small></article></div>})}
     </div>)}
     
    </div>
    <div className="chat-composer-wrap">{notice&&<div className="chat-notice">{notice}</div>}<div className="chat-composer"><textarea value={draft} onChange={e=>setDraft(e.target.value)} onKeyDown={keyDown} placeholder={"Kirim pesan ke "+room.name+"..."} rows={2} maxLength={4000} disabled={sending||loading}/><div className="chat-composer-footer"><span>Enter untuk kirim · Shift + Enter untuk baris baru · {draft.length}/4000</span><button onClick={()=>void send()} disabled={!draft.trim()||sending||loading}><Send size={15}/>{sending?"Mengirim...":"Kirim"}</button></div></div><div className="chat-runtime-note"><CircleHelp size={13}/><span>{demoMode?"Mode demo: pesan hanya tersimpan di browser ini.":runtimeActive?"AI Runtime aktif untuk agen pilot yang diizinkan. Pesan di Team Chat hanya disimpan sebagai percakapan; jalankan instruksi melalui 4G AI Orchestrator. Diskusi otomatis antaragen belum diaktifkan.":"AI Runtime belum aktif. Pesan di Team Chat hanya disimpan dan tidak otomatis menjalankan agen."}</span></div></div>
   </section>
   <aside className={showMembers?"chat-members open":"chat-members"}><div className="chat-members-head"><div><span className="eyebrow">ROOM PARTICIPANTS</span><h3>Anggota ruang</h3></div><button onClick={()=>setShowMembers(false)} aria-label="Tutup anggota">×</button></div>
    <div className="chat-founder-card"><span className="chat-member-avatar founder">FR</span><div><b>Founder / CEO</b><small>Anda · Admin ruang</small></div><span className="chat-admin-pill">OWNER</span></div>
    <div className="chat-member-list">{members.map((name,i)=>{const status=pilotStatuses[name]??"blueprint";const isPilot=status!=="blueprint";const label=status==="tested"?"Pilot runtime · sudah diuji":status==="ready"?"Pilot runtime · siap dipanggil":"Blueprint · belum aktif";return <div className="chat-member" key={name+"-"+i}><span className="chat-member-avatar"><Bot size={15}/></span><div><b>{name}</b><small>{label}</small></div><span className="chat-presence-off" style={isPilot?{background:"#68d8c5",boxShadow:"0 0 8px #68d8c5"}:undefined}/></div>})}</div>
    <div className="chat-members-foot"><LockKeyhole size={14}/><span>Hanya Founder dapat mengelola ruang pada versi ini.</span></div>
   </aside>
  </div>
 </div>;
}
