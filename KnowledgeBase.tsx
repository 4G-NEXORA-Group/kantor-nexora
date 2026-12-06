import { useEffect, useMemo, useState } from "react";
import { supabase } from "./supabaseClient";
import { BookOpen, FilePlus2, FileText, Pencil, Search, Trash2, X } from "lucide-react";

type KnowledgeDocument={id:string;title:string;category:string;content:string;tags:string[];source_url:string;created_at:string};
const STORAGE_KEY="4g-nexora-knowledge-base-v1";
const categories=["Company Profile","SOP & Kebijakan","Strategi Bisnis","Teknis & Sistem","Produk & Layanan","Riset & Referensi","Lainnya"];
const emptyForm={title:"",category:"SOP & Kebijakan",content:"",tags:"",source_url:""};
function safeUrl(value:string){if(!value.trim())return true;try{const u=new URL(value);return u.protocol==="https:"||u.protocol==="http:";}catch{return false;}}
export default function KnowledgeBase({demoMode,founderId}:{demoMode:boolean;founderId?:string}){
  const [documents,setDocuments]=useState<KnowledgeDocument[]>([]);
  const [search,setSearch]=useState("");
  const [category,setCategory]=useState("Semua kategori");
  const [form,setForm]=useState(emptyForm);
  const [editingId,setEditingId]=useState<string|null>(null);
  const [formOpen,setFormOpen]=useState(false);
  const [loading,setLoading]=useState(true);
  const [saving,setSaving]=useState(false);
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");
  useEffect(()=>{
    let active=true;
    async function load(){
      if(demoMode){
        try{const raw=window.localStorage.getItem(STORAGE_KEY);if(raw&&active)setDocuments(JSON.parse(raw) as KnowledgeDocument[]);}
        catch{if(active)setError("Data Knowledge Base lokal tidak dapat dibaca.");}
        if(active)setLoading(false);
        return;
      }
      if(!supabase){if(active)setLoading(false);return;}
      const {data,error:loadError}=await supabase.from("knowledge_documents").select("id,title,category,content,tags,source_url,created_at").order("updated_at",{ascending:false});
      if(!active)return;
      if(loadError)setError("Dokumen gagal dimuat: "+loadError.message);
      else setDocuments((data??[]) as KnowledgeDocument[]);
      setLoading(false);
    }
    void load();
    return()=>{active=false;};
  },[demoMode]);
  const filtered=useMemo(()=>documents.filter(d=>(category==="Semua kategori"||d.category===category)&&(d.title+" "+d.content+" "+d.tags.join(" ")).toLowerCase().includes(search.toLowerCase())),[documents,search,category]);
  function openNew(){setEditingId(null);setForm(emptyForm);setFormOpen(true);setError("");}
  function openEdit(doc:KnowledgeDocument){setEditingId(doc.id);setForm({title:doc.title,category:doc.category,content:doc.content,tags:doc.tags.join(", "),source_url:doc.source_url||""});setFormOpen(true);setError("");}
  async function save(){
    if(!form.title.trim()||!form.content.trim()){setError("Judul dan isi dokumen wajib diisi.");return;}
    if(!safeUrl(form.source_url)){setError("Tautan referensi harus menggunakan alamat http atau https.");return;}
    setSaving(true);setError("");setNotice("");
    const now=new Date().toISOString();
    const tags=form.tags.split(",").map(t=>t.trim()).filter(Boolean);
    try{
      if(demoMode){
        const item:KnowledgeDocument={id:editingId??"DOC-"+Date.now(),title:form.title.trim(),category:form.category,content:form.content.trim(),tags,source_url:form.source_url.trim(),created_at:now};
        const next=editingId?documents.map(d=>d.id===editingId?item:d):[item,...documents];
        window.localStorage.setItem(STORAGE_KEY,JSON.stringify(next));setDocuments(next);
      }else{
        if(!supabase)throw new Error("Koneksi database belum tersedia.");
        if(editingId){
          const {data,error:updateError}=await supabase.from("knowledge_documents").update({title:form.title.trim(),category:form.category,content:form.content.trim(),tags,source_url:form.source_url.trim(),updated_by:founderId}).eq("id",editingId).select("id,title,category,content,tags,source_url,created_at").single();
          if(updateError)throw updateError;
          setDocuments(prev=>prev.map(d=>d.id===editingId?data as KnowledgeDocument:d));
        }else{
          const {data,error:insertError}=await supabase.from("knowledge_documents").insert({title:form.title.trim(),category:form.category,content:form.content.trim(),tags,source_url:form.source_url.trim(),created_by:founderId,updated_by:founderId}).select("id,title,category,content,tags,source_url,created_at").single();
          if(insertError)throw insertError;
          setDocuments(prev=>[data as KnowledgeDocument,...prev]);
        }
      }
      setFormOpen(false);setForm(emptyForm);setEditingId(null);setNotice("Dokumen berhasil disimpan.");
    }catch(err){setError(err instanceof Error?err.message:"Dokumen gagal disimpan.");}
    finally{setSaving(false);}
  }
  async function remove(doc:KnowledgeDocument){
    if(!window.confirm("Hapus dokumen '"+doc.title+"'?"))return;
    setError("");setNotice("");
    try{
      if(demoMode){const next=documents.filter(d=>d.id!==doc.id);window.localStorage.setItem(STORAGE_KEY,JSON.stringify(next));setDocuments(next);}
      else{if(!supabase)throw new Error("Koneksi database belum tersedia.");const {error:deleteError}=await supabase.from("knowledge_documents").delete().eq("id",doc.id);if(deleteError)throw deleteError;setDocuments(prev=>prev.filter(d=>d.id!==doc.id));}
      setNotice("Dokumen berhasil dihapus.");
    }catch(err){setError(err instanceof Error?err.message:"Dokumen gagal dihapus.");}
  }
  return <div className="feature-page">
    <div className="page-intro"><span className="eyebrow">BUILD 05 · COMPANY KNOWLEDGE</span><h2>4G Knowledge Base</h2><p>Pusat dokumentasi internal untuk company profile, SOP, strategi, panduan operasional, konfigurasi, dan referensi 4G NEXORA Group.</p></div>
    <div className="knowledge-toolbar"><div className="feature-search"><Search size={15}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Cari judul, isi, atau tag dokumen..."/></div><button className="primary" onClick={openNew}><FilePlus2 size={15}/> Tambah dokumen</button></div>
    <div className="knowledge-filter"><select value={category} onChange={e=>setCategory(e.target.value)}><option>Semua kategori</option>{categories.map(c=><option key={c}>{c}</option>)}</select><span>{filtered.length} dari {documents.length} dokumen</span><span className="feature-footnote">{demoMode?"Mode demo browser":"Database internal perusahaan"}</span></div>
    {loading?<section className="panel"><p className="muted">Memuat dokumen...</p></section>:filtered.length===0?<section className="panel knowledge-empty"><BookOpen size={28}/><b>Belum ada dokumen yang cocok</b><span>Tambahkan dokumen pertama untuk mulai membangun pengetahuan perusahaan.</span></section>:<div className="knowledge-grid">{filtered.map(doc=><article className="panel knowledge-card" key={doc.id}><div className="knowledge-card-top"><span className="knowledge-icon"><FileText size={17}/></span><span className="tag">{doc.category}</span></div><h3>{doc.title}</h3><p>{doc.content.length>230?doc.content.slice(0,230)+"…":doc.content}</p><div className="knowledge-tags">{doc.tags.map(tag=><span key={tag}>{tag}</span>)}</div>{doc.source_url&&<a href={doc.source_url} target="_blank" rel="noreferrer">Buka referensi ↗</a>}<div className="knowledge-card-actions"><small>{new Date(doc.created_at).toLocaleDateString("id-ID")}</small><button onClick={()=>openEdit(doc)} title="Edit"><Pencil size={14}/></button><button onClick={()=>void remove(doc)} title="Hapus"><Trash2 size={14}/></button></div></article>)}</div>}
    {error&&<p className="feature-error">{error}</p>}{notice&&<p className="feature-success">{notice}</p>}
    {formOpen&&<div className="feature-modal-backdrop"><section className="feature-modal"><div className="panel-head"><div><span className="eyebrow">KNOWLEDGE DOCUMENT</span><h3>{editingId?"Edit dokumen":"Dokumen baru"}</h3></div><button className="icon-btn" onClick={()=>setFormOpen(false)}><X size={16}/></button></div>
      <label className="feature-field"><span>Judul</span><input value={form.title} onChange={e=>setForm(p=>({...p,title:e.target.value}))} placeholder="Contoh: SOP pengelolaan prospek"/></label>
      <label className="feature-field"><span>Kategori</span><select value={form.category} onChange={e=>setForm(p=>({...p,category:e.target.value}))}>{categories.map(c=><option key={c}>{c}</option>)}</select></label>
      <label className="feature-field"><span>Isi dokumen</span><textarea rows={9} value={form.content} onChange={e=>setForm(p=>({...p,content:e.target.value}))} placeholder="Tuliskan isi SOP, panduan, keputusan, atau informasi penting..."/></label>
      <label className="feature-field"><span>Tag (pisahkan dengan koma)</span><input value={form.tags} onChange={e=>setForm(p=>({...p,tags:e.target.value}))} placeholder="operasional, founder, SOP"/></label>
      <label className="feature-field"><span>Tautan referensi (opsional)</span><input value={form.source_url} onChange={e=>setForm(p=>({...p,source_url:e.target.value}))} placeholder="https://..."/></label>
      <p className="feature-footnote">Konten disimpan sebagai teks. File lampiran dan pemrosesan AI belum termasuk pada build ini.</p>
      {error&&<p className="feature-error">{error}</p>}<div className="feature-actions"><button className="primary" disabled={saving} onClick={()=>void save()}><FilePlus2 size={15}/>{saving?"Menyimpan...":"Simpan dokumen"}</button><button className="secondary-btn" onClick={()=>setFormOpen(false)}>Batal</button></div>
    </section></div>}
  </div>;
}
