import {useCallback,useEffect,useMemo,useState} from "react";
import type {FormEvent} from "react";
import {ArrowDownCircle,ArrowUpCircle,CalendarDays,Download,Plus,RefreshCw,Search,ShieldCheck,Wallet,XCircle} from "lucide-react";
import {supabase} from "./supabaseClient";

type TransactionType="income"|"expense";
type TransactionStatus="posted"|"void";
type FinanceTransaction={
 id:string;
 transaction_type:TransactionType;
 amount:number|string;
 category:string;
 description:string;
 transaction_date:string;
 payment_method:string;
 reference_code:string;
 status:TransactionStatus;
 void_reason:string;
 created_by:string;
 created_at:string;
 updated_at:string;
};
type FinanceForm={
 transaction_type:TransactionType;
 amount:string;
 category:string;
 description:string;
 transaction_date:string;
 payment_method:string;
 reference_code:string;
};

const incomeCategories=["Penjualan Jasa Website","Pendapatan Maintenance","Penjualan Produk","Pendapatan Lainnya"];
const expenseCategories=["Operasional","Domain & Hosting","Tools & Software","Marketing","Transportasi","Perlengkapan","Administrasi & Pajak","Pengeluaran Lainnya"];
const paymentMethods=["Transfer Bank","Tunai","QRIS","E-Wallet","Payment Gateway","Lainnya"];
const transactionColumns="id,transaction_type,amount,category,description,transaction_date,payment_method,reference_code,status,void_reason,created_by,created_at,updated_at";

function currentMonth(){
 const now=new Date();
 return now.getFullYear()+"-"+String(now.getMonth()+1).padStart(2,"0");
}
function today(){
 const now=new Date();
 return now.getFullYear()+"-"+String(now.getMonth()+1).padStart(2,"0")+"-"+String(now.getDate()).padStart(2,"0");
}
function monthRange(month:string){
 const [year,monthNumber]=month.split("-").map(Number);
 const start=new Date(year,monthNumber-1,1);
 const end=new Date(year,monthNumber,1);
 const iso=(value:Date)=>value.getFullYear()+"-"+String(value.getMonth()+1).padStart(2,"0")+"-"+String(value.getDate()).padStart(2,"0");
 return {start:iso(start),end:iso(end)};
}
function idr(value:number){
 return new Intl.NumberFormat("id-ID",{style:"currency",currency:"IDR",maximumFractionDigits:0}).format(value);
}
function amountNumber(value:number|string){
 const parsed=typeof value==="number"?value:Number(value);
 return Number.isFinite(parsed)?parsed:0;
}
function csvCell(value:unknown){
 const text=String(value??"");
 return '"'+text.replace(/"/g,'""')+'"';
}

export default function FinanceDashboard({demoMode,founderId}:{demoMode:boolean;founderId?:string}){
 const [month,setMonth]=useState(currentMonth());
 const [transactions,setTransactions]=useState<FinanceTransaction[]>([]);
 const [loading,setLoading]=useState(true);
 const [saving,setSaving]=useState(false);
 const [error,setError]=useState("");
 const [notice,setNotice]=useState("");
 const [showForm,setShowForm]=useState(false);
 const [search,setSearch]=useState("");
 const [typeFilter,setTypeFilter]=useState<"all"|TransactionType>("all");
 const [voidTarget,setVoidTarget]=useState<FinanceTransaction|null>(null);
 const [voidReason,setVoidReason]=useState("");
 const [voidSaving,setVoidSaving]=useState(false);
 const [form,setForm]=useState<FinanceForm>({
  transaction_type:"income",
  amount:"",
  category:incomeCategories[0],
  description:"",
  transaction_date:today(),
  payment_method:paymentMethods[0],
  reference_code:""
 });

 const loadTransactions=useCallback(async(targetMonth:string)=>{
  if(demoMode||!supabase||!founderId){setTransactions([]);setLoading(false);return;}
  setLoading(true);setError("");
  try{
   const range=monthRange(targetMonth);
   const {data,error:queryError}=await supabase
    .from("finance_transactions")
    .select(transactionColumns)
    .gte("transaction_date",range.start)
    .lt("transaction_date",range.end)
    .order("transaction_date",{ascending:false})
    .order("created_at",{ascending:false})
    .limit(500);
   if(queryError)throw queryError;
   setTransactions((data??[]) as FinanceTransaction[]);
  }catch(err){
   setError(err instanceof Error?err.message:"Data keuangan tidak dapat dimuat.");
  }finally{setLoading(false);}
 },[demoMode,founderId]);

 useEffect(()=>{void loadTransactions(month)},[loadTransactions,month]);

 const filtered=useMemo(()=>{
  const needle=search.trim().toLocaleLowerCase("id-ID");
  return transactions.filter(item=>{
   const matchesType=typeFilter==="all"||item.transaction_type===typeFilter;
   const matchesSearch=!needle||[item.category,item.description,item.payment_method,item.reference_code]
    .join(" ").toLocaleLowerCase("id-ID").includes(needle);
   return matchesType&&matchesSearch;
  });
 },[transactions,search,typeFilter]);

 const totals=useMemo(()=>{
  const posted=transactions.filter(item=>item.status==="posted");
  const income=posted.filter(item=>item.transaction_type==="income").reduce((sum,item)=>sum+amountNumber(item.amount),0);
  const expense=posted.filter(item=>item.transaction_type==="expense").reduce((sum,item)=>sum+amountNumber(item.amount),0);
  return {income,expense,net:income-expense,count:posted.length,voided:transactions.length-posted.length};
 },[transactions]);

 function changeType(next:TransactionType){
  setForm(current=>({...current,transaction_type:next,category:next==="income"?incomeCategories[0]:expenseCategories[0]}));
 }

 async function submitTransaction(event:FormEvent<HTMLFormElement>){
  event.preventDefault();
  if(!supabase||!founderId||demoMode)return;
  const amount=Number(form.amount);
  if(!Number.isSafeInteger(amount)||amount<=0||amount>999999999999999){
   setError("Nominal harus berupa Rupiah bilangan bulat yang lebih besar dari nol.");
   return;
  }
  if(form.description.trim().length<3){
   setError("Keterangan transaksi minimal 3 karakter.");
   return;
  }
  setSaving(true);setError("");setNotice("");
  try{
   const payload={
    transaction_type:form.transaction_type,
    amount,
    category:form.category,
    description:form.description.trim(),
    transaction_date:form.transaction_date,
    payment_method:form.payment_method,
    reference_code:form.reference_code.trim(),
    created_by:founderId
   };
   const {error:insertError}=await supabase.from("finance_transactions").insert(payload);
   if(insertError)throw insertError;
   const targetMonth=form.transaction_date.slice(0,7);
   setMonth(targetMonth);
   await loadTransactions(targetMonth);
   setForm({
    transaction_type:"income",amount:"",category:incomeCategories[0],
    description:"",transaction_date:today(),payment_method:paymentMethods[0],reference_code:""
   });
   setShowForm(false);
   setNotice("Transaksi berhasil disimpan ke database keuangan Founder.");
  }catch(err){
   setError(err instanceof Error?err.message:"Transaksi gagal disimpan.");
  }finally{setSaving(false);}
 }

 async function confirmVoid(){
  if(!supabase||!founderId||!voidTarget||voidReason.trim().length<5)return;
  setVoidSaving(true);setError("");setNotice("");
  try{
   const {error:updateError}=await supabase.from("finance_transactions")
    .update({status:"void",void_reason:voidReason.trim(),voided_at:new Date().toISOString(),voided_by:founderId})
    .eq("id",voidTarget.id).eq("status","posted");
   if(updateError)throw updateError;
   await loadTransactions(month);
   setNotice("Transaksi dibatalkan. Catatan dan alasan pembatalan tetap tersimpan di audit log.");
   setVoidTarget(null);setVoidReason("");
  }catch(err){
   setError(err instanceof Error?err.message:"Transaksi tidak dapat dibatalkan.");
  }finally{setVoidSaving(false);}
 }

 function exportCsv(){
  const headers=["Tanggal","Jenis","Kategori","Keterangan","Nominal IDR","Metode","Referensi","Status","Alasan pembatalan"];
  const rows=filtered.map(item=>[
   item.transaction_date,item.transaction_type==="income"?"Pemasukan":"Pengeluaran",item.category,
   item.description,amountNumber(item.amount),item.payment_method,item.reference_code,
   item.status==="posted"?"Tercatat":"Dibatalkan",item.void_reason
  ]);
  const content="\uFEFF"+[headers,...rows].map(row=>row.map(csvCell).join(",")).join("\r\n");
  const url=URL.createObjectURL(new Blob([content],{type:"text/csv;charset=utf-8;"}));
  const link=document.createElement("a");
  link.href=url;link.download="4g-nexora-keuangan-"+month+".csv";link.click();
  URL.revokeObjectURL(url);
 }

 const categories=form.transaction_type==="income"?incomeCategories:expenseCategories;

 if(demoMode||!supabase||!founderId){
  return <div className="feature-page"><div className="page-intro"><span className="eyebrow">FOUNDER FINANCE · PRIVATE</span><h2>Dashboard Keuangan</h2><p>Data keuangan hanya tersedia melalui sesi Founder yang terhubung ke database.</p></div><div className="finance-security-note"><ShieldCheck size={18}/><div><b>Akses Founder diperlukan</b><span>Mode demo tidak menyimpan transaksi keuangan.</span></div></div></div>;
 }

 return <div className="feature-page finance-page">
  <div className="page-intro finance-page-heading">
   <div><span className="eyebrow">FOUNDER FINANCE · IDR LEDGER</span><h2>Dashboard Keuangan</h2><p>Pantau pemasukan, pengeluaran, dan saldo bersih 4G NEXORA Group. Seluruh catatan tersimpan di Supabase.</p></div>
   <div className="finance-heading-actions">
    <button className="finance-secondary-button" onClick={()=>void loadTransactions(month)} disabled={loading}><RefreshCw size={15}/> Segarkan</button>
    <button className="primary" onClick={()=>{setShowForm(value=>!value);setError("");}}><Plus size={15}/> Tambah transaksi</button>
   </div>
  </div>

  <div className="finance-security-note"><ShieldCheck size={18}/><div><b>Ledger privat · Founder only</b><span>Hanya akun Founder yang dapat membaca atau mencatat transaksi. Data tidak dikirim ke agen AI. Penghapusan permanen dinonaktifkan; transaksi keliru dibatalkan dengan alasan dan jejak audit.</span></div></div>

  <section className="finance-summary-grid">
   <article className="finance-summary-card income"><div className="finance-summary-top"><span>Total pemasukan</span><ArrowDownCircle size={18}/></div><strong>{idr(totals.income)}</strong><small>Transaksi tercatat pada bulan terpilih</small></article>
   <article className="finance-summary-card expense"><div className="finance-summary-top"><span>Total pengeluaran</span><ArrowUpCircle size={18}/></div><strong>{idr(totals.expense)}</strong><small>Transaksi tercatat pada bulan terpilih</small></article>
   <article className={totals.net>=0?"finance-summary-card net":"finance-summary-card negative"}><div className="finance-summary-top"><span>Arus kas bersih</span><Wallet size={18}/></div><strong>{idr(totals.net)}</strong><small>Pemasukan dikurangi pengeluaran</small></article>
   <article className="finance-summary-card count"><div className="finance-summary-top"><span>Transaksi aktif</span><CalendarDays size={18}/></div><strong>{totals.count}</strong><small>{totals.voided} transaksi dibatalkan</small></article>
  </section>

  {showForm&&<section className="panel finance-form-panel">
   <div className="panel-head"><div><span className="eyebrow">NEW LEDGER ENTRY</span><h3>Catat transaksi keuangan</h3></div><button className="finance-close-button" onClick={()=>setShowForm(false)} aria-label="Tutup formulir"><XCircle size={17}/></button></div>
   <form onSubmit={submitTransaction}>
    <div className="finance-type-switch">
     <button type="button" className={form.transaction_type==="income"?"active income":" "} onClick={()=>changeType("income")}><ArrowDownCircle size={16}/> Pemasukan</button>
     <button type="button" className={form.transaction_type==="expense"?"active expense":" "} onClick={()=>changeType("expense")}><ArrowUpCircle size={16}/> Pengeluaran</button>
    </div>
    <div className="finance-form-grid">
     <label className="feature-field"><span>Nominal (Rupiah)</span><input type="number" inputMode="numeric" min="1" max="999999999999999" step="1" required value={form.amount} onChange={event=>setForm(current=>({...current,amount:event.target.value}))} placeholder="Contoh: 750000"/></label>
     <label className="feature-field"><span>Tanggal transaksi</span><input type="date" required value={form.transaction_date} onChange={event=>setForm(current=>({...current,transaction_date:event.target.value}))}/></label>
     <label className="feature-field"><span>Kategori</span><select value={form.category} onChange={event=>setForm(current=>({...current,category:event.target.value}))}>{categories.map(category=><option key={category} value={category}>{category}</option>)}</select></label>
     <label className="feature-field"><span>Metode pembayaran</span><select value={form.payment_method} onChange={event=>setForm(current=>({...current,payment_method:event.target.value}))}>{paymentMethods.map(method=><option key={method} value={method}>{method}</option>)}</select></label>
     <label className="feature-field finance-full-field"><span>Keterangan transaksi</span><input required minLength={3} maxLength={500} value={form.description} onChange={event=>setForm(current=>({...current,description:event.target.value}))} placeholder="Contoh: Pembayaran pembuatan website paket Starter"/></label>
     <label className="feature-field finance-full-field"><span>Nomor referensi (opsional)</span><input maxLength={120} value={form.reference_code} onChange={event=>setForm(current=>({...current,reference_code:event.target.value}))} placeholder="Contoh: INV-2026-001"/></label>
    </div>
    <div className="finance-form-footer"><small>Nominal dicatat dalam IDR tanpa desimal. Jangan masukkan nomor rekening, password, atau data pribadi pelanggan di kolom keterangan.</small><button className="primary" type="submit" disabled={saving}>{saving?"Menyimpan...":"Simpan transaksi"}</button></div>
   </form>
  </section>}

  <section className="panel finance-ledger-panel">
   <div className="panel-head finance-ledger-heading"><div><span className="eyebrow">FINANCIAL LEDGER</span><h3>Riwayat transaksi</h3></div><button className="finance-secondary-button" onClick={exportCsv} disabled={filtered.length===0}><Download size={15}/> Ekspor CSV</button></div>
   <div className="finance-filters">
    <label className="finance-month-filter"><CalendarDays size={15}/><input type="month" value={month} onChange={event=>setMonth(event.target.value||currentMonth())}/></label>
    <select aria-label="Filter jenis transaksi" value={typeFilter} onChange={event=>setTypeFilter(event.target.value as "all"|TransactionType)}><option value="all">Semua transaksi</option><option value="income">Pemasukan</option><option value="expense">Pengeluaran</option></select>
    <label className="finance-search"><Search size={15}/><input value={search} onChange={event=>setSearch(event.target.value)} placeholder="Cari kategori, keterangan, referensi..."/></label>
   </div>
   {error&&<div className="feature-error finance-message">{error}</div>}
   {notice&&<div className="feature-success finance-message">{notice}</div>}
   {loading?<div className="finance-empty">Memuat catatan keuangan...</div>:filtered.length===0?<div className="finance-empty"><Wallet size={25}/><b>Belum ada transaksi untuk filter ini</b><span>Tambahkan catatan pemasukan atau pengeluaran untuk mulai membangun laporan keuangan.</span></div>:<div className="finance-table-wrap">
    <table className="finance-table">
     <thead><tr><th>Tanggal</th><th>Jenis & kategori</th><th>Keterangan</th><th>Metode</th><th className="amount-column">Nominal</th><th>Status</th><th>Aksi</th></tr></thead>
     <tbody>{filtered.map(item=><tr key={item.id} className={item.status==="void"?"voided":""}>
      <td data-label="Tanggal">{new Date(item.transaction_date+"T00:00:00").toLocaleDateString("id-ID",{day:"2-digit",month:"short",year:"numeric"})}</td>
      <td data-label="Jenis & kategori"><span className={item.transaction_type==="income"?"finance-kind income":"finance-kind expense"}>{item.transaction_type==="income"?"Pemasukan":"Pengeluaran"}</span><small className="finance-category">{item.category}</small></td>
      <td data-label="Keterangan"><b className="finance-description">{item.description}</b>{item.reference_code&&<small className="finance-category">Ref: {item.reference_code}</small>}{item.status==="void"&&<small className="finance-void-reason">Alasan: {item.void_reason}</small>}</td>
      <td data-label="Metode">{item.payment_method}</td>
      <td data-label="Nominal" className={"amount-column "+(item.transaction_type==="income"?"amount-income":"amount-expense")}>{item.transaction_type==="income"?"+":"−"}{idr(amountNumber(item.amount))}</td>
      <td data-label="Status"><span className={item.status==="posted"?"finance-state posted":"finance-state void"}>{item.status==="posted"?"Tercatat":"Dibatalkan"}</span></td>
      <td data-label="Aksi">{item.status==="posted"&&<button className="finance-void-button" onClick={()=>{setVoidTarget(item);setVoidReason("");}} title="Batalkan transaksi">Batalkan</button>}</td>
     </tr>)}</tbody>
    </table>
   </div>}
   <div className="finance-ledger-footer"><span>Menampilkan {filtered.length} dari {transactions.length} transaksi bulan ini · 500 data terbaru dimuat.</span><span>Saldo hanya menghitung transaksi berstatus Tercatat.</span></div>
  </section>

  {voidTarget&&<div className="finance-modal-backdrop" role="presentation" onMouseDown={event=>{if(event.target===event.currentTarget)setVoidTarget(null);}}>
   <section className="finance-void-modal" role="dialog" aria-modal="true" aria-labelledby="finance-void-title">
    <div className="panel-head"><div><span className="eyebrow">AUDITED CORRECTION</span><h3 id="finance-void-title">Batalkan transaksi?</h3></div><button className="finance-close-button" onClick={()=>setVoidTarget(null)} aria-label="Tutup"><XCircle size={17}/></button></div>
    <p>Transaksi {idr(amountNumber(voidTarget.amount))} akan dikeluarkan dari perhitungan saldo, tetapi catatannya tetap disimpan. Tindakan ini tidak dapat dibatalkan.</p>
    <label className="feature-field"><span>Alasan pembatalan (wajib)</span><textarea rows={3} minLength={5} maxLength={300} value={voidReason} onChange={event=>setVoidReason(event.target.value)} placeholder="Contoh: Nominal salah input, akan dicatat ulang."/></label>
    <div className="finance-form-footer"><button className="finance-secondary-button" onClick={()=>setVoidTarget(null)}>Kembali</button><button className="finance-void-confirm" onClick={()=>void confirmVoid()} disabled={voidSaving||voidReason.trim().length<5}>{voidSaving?"Membatalkan...":"Konfirmasi pembatalan"}</button></div>
   </section>
  </div>}
 </div>;
}
