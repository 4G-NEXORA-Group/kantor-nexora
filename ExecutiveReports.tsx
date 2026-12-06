import { useMemo, useState } from "react";
import { ApprovalRequest } from "./approvalData";
import { BarChart3, ClipboardList, Download, ShieldCheck, TrendingUp } from "lucide-react";

type ReportTask={id:string|number;title:string;division:string;priority:string;status:string};
function csvCell(value:unknown){return '"'+String(value??"").replace(/"/g,'""')+'"';}
export default function ExecutiveReports({tasks,approvals}:{tasks:ReportTask[];approvals:ApprovalRequest[]}){
  const [period,setPeriod]=useState("30");
  const taskDone=tasks.filter(t=>t.status==="Selesai").length;
  const taskRunning=tasks.filter(t=>t.status==="Berjalan").length;
  const taskWaiting=tasks.filter(t=>t.status==="Menunggu").length;
  const taskBlocked=tasks.filter(t=>t.status==="Tertahan").length;
  const approvalPending=approvals.filter(a=>a.status==="Menunggu").length;
  const approvalApproved=approvals.filter(a=>a.status.startsWith("Disetujui")).length;
  const approvalRejected=approvals.filter(a=>a.status.startsWith("Ditolak")).length;
  const approvalResolved=approvalApproved+approvalRejected;
  const resolutionRate=approvals.length?Math.round(approvalResolved/approvals.length*100):0;
  const summary=useMemo(()=>{
    const points:string[]=[];
    points.push(tasks.length+" tugas terdaftar; "+taskDone+" selesai, "+taskRunning+" berjalan, dan "+taskWaiting+" menunggu.");
    points.push(approvalPending+" permintaan masih menunggu keputusan Founder; "+approvalApproved+" disetujui dan "+approvalRejected+" ditolak.");
    if(taskBlocked>0)points.push(taskBlocked+" tugas berstatus tertahan dan perlu ditinjau.");
    if(approvalPending>0)points.push("Prioritas tindak lanjut: tinjau antrean Approval Center sebelum tindakan eksternal dilakukan.");
    if(tasks.length===0&&approvals.length===0)points.push("Belum ada data operasional yang cukup untuk membuat analisis.");
    return points.join(" ");
  },[tasks.length,taskDone,taskRunning,taskWaiting,taskBlocked,approvalPending,approvalApproved,approvalRejected,approvals.length]);
  function exportCsv(){
    const rows=[
      ["Laporan","4G NEXORA GROUP Executive Operations Report"],
      ["Dibuat pada",new Date().toLocaleString("id-ID")],
      ["Cakupan tampilan",period+" hari (label periode; metrik dihitung dari data yang tersedia)"],
      [],
      ["METRIK","JUMLAH"],
      ["Total tugas",tasks.length],["Tugas selesai",taskDone],["Tugas berjalan",taskRunning],["Tugas menunggu",taskWaiting],["Tugas tertahan",taskBlocked],
      ["Total permintaan approval",approvals.length],["Approval menunggu",approvalPending],["Approval disetujui",approvalApproved],["Approval ditolak",approvalRejected],["Rasio keputusan",resolutionRate+"%"],
      [],
      ["DAFTAR TUGAS"],["Judul","Divisi/Agen","Prioritas","Status"],...tasks.map(t=>[t.title,t.division,t.priority,t.status]),
      [],
      ["DAFTAR PERSETUJUAN"],["Judul","Pemohon","Kategori","Risiko","Status","Tanggal permintaan"],...approvals.map(a=>[a.title,a.owner,a.category,a.risk,a.status,a.requestedAt])
    ];
    const blob=new Blob(["\ufeff"+rows.map(r=>r.map(csvCell).join(",")).join("\r\n")],{type:"text/csv;charset=utf-8"});
    const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download="4G-NEXORA-Executive-Report-"+new Date().toISOString().slice(0,10)+".csv";document.body.appendChild(a);a.click();a.remove();URL.revokeObjectURL(url);
  }
  return <div className="feature-page">
    <div className="page-intro"><span className="eyebrow">BUILD 06 · EXECUTIVE INTELLIGENCE</span><h2>Executive Reports</h2><p>Ringkasan kinerja operasional dari data Task Manager dan Approval Center. Laporan ini dihitung dari data yang tersedia, bukan prediksi atau analisis AI.</p></div>
    <div className="report-toolbar"><label>Label periode laporan <select value={period} onChange={e=>setPeriod(e.target.value)}><option value="7">7 hari</option><option value="30">30 hari</option><option value="90">90 hari</option></select></label><button className="primary" onClick={exportCsv}><Download size={15}/> Ekspor CSV</button></div>
    <div className="report-metrics">
      <article className="stat-card"><div className="stat-icon"><ClipboardList/></div><div><span>Total tugas</span><strong>{tasks.length}</strong><small>{taskDone} selesai</small></div></article>
      <article className="stat-card"><div className="stat-icon"><TrendingUp/></div><div><span>Tugas berjalan</span><strong>{taskRunning}</strong><small>{taskWaiting} menunggu · {taskBlocked} tertahan</small></div></article>
      <article className="stat-card"><div className="stat-icon"><ShieldCheck/></div><div><span>Approval tertunda</span><strong>{approvalPending}</strong><small>{approvalResolved} sudah diputuskan</small></div></article>
      <article className="stat-card"><div className="stat-icon"><BarChart3/></div><div><span>Rasio keputusan</span><strong>{resolutionRate}%</strong><small>{approvalApproved} disetujui · {approvalRejected} ditolak</small></div></article>
    </div>
    <div className="report-panels">
      <section className="panel"><div className="panel-head"><div><span className="eyebrow">OPERATIONS SUMMARY</span><h3>Ringkasan eksekutif</h3></div><span className="tag">RULE-BASED</span></div><p className="report-summary">{summary}</p><small className="feature-footnote">Diperbarui saat halaman dibuka berdasarkan data lokal atau database yang sudah terhubung.</small></section>
      <section className="panel"><div className="panel-head"><div><span className="eyebrow">MANAGEMENT ATTENTION</span><h3>Perlu perhatian</h3></div></div><div className="attention-row"><span>Approval menunggu keputusan</span><b>{approvalPending}</b></div><div className="attention-row"><span>Tugas tertahan</span><b>{taskBlocked}</b></div><div className="attention-row"><span>Tugas belum selesai</span><b>{taskWaiting+taskRunning+taskBlocked}</b></div><div className="attention-row"><span>Keputusan tercatat</span><b>{approvalResolved}</b></div></section>
    </div>
    <section className="panel report-disclaimer"><ShieldCheck size={17}/><p><b>Catatan integritas laporan.</b> Angka hanya mencerminkan data yang sudah tercatat. Periode 7/30/90 hari merupakan label cakupan tampilan saat ini; penyaringan berdasarkan tanggal belum diterapkan. Tidak ada transaksi, publikasi, atau aksi eksternal yang dijalankan dari laporan.</p></section>
  </div>;
}
