import type { SupabaseClient } from "@supabase/supabase-js";
import { agents } from "./agentRegistry";
import type { ApprovalAuditEntry, ApprovalDetails, ApprovalRequest, ApprovalStatus } from "./approvalData";

export type WorkspaceTask = {
  id: string;
  title: string;
  division: string;
  priority: string;
  status: string;
};

export type WorkspaceData = {
  tasks: WorkspaceTask[];
  approvals: ApprovalRequest[];
  history: ApprovalAuditEntry[];
};

type DbTask = {
  id: string;
  title: string;
  assigned_agent: string | null;
  division_id: string;
  priority: string;
  status: string;
  created_at: string;
};

type DbApproval = {
  id: string;
  title: string;
  category: string;
  details: unknown;
  status: string;
  requester_label: string;
  summary: string;
  risk_level: string;
  created_at: string;
  decided_at: string | null;
  decision_note: string;
};

type DbAudit = {
  id: number | string;
  actor_id: string | null;
  action: string;
  resource_type: string;
  resource_id: string | null;
  metadata: Record<string, unknown> | null;
  created_at: string;
};

const divisionLabels: Record<string, string> = {
  hq: "Kantor Pusat",
  digital: "Digital Services",
  technology: "Technology",
  commercial: "Commercial",
  product: "Product",
  knowledge: "Knowledge",
  ventures: "Business Ventures"
};

const priorityLabels: Record<string, string> = {
  low: "Rendah",
  medium: "Sedang",
  high: "Tinggi",
  urgent: "Mendesak"
};

const taskStatusLabels: Record<string, string> = {
  draft: "Draft",
  queued: "Menunggu",
  in_progress: "Berjalan",
  blocked: "Tertahan",
  completed: "Selesai",
  cancelled: "Dibatalkan"
};

const emptyDetails: ApprovalDetails = {
  draftUrl: "",
  channel: "",
  targetAudience: "",
  plannedPublishAt: "",
  rightsConfirmed: false,
  provider: "",
  budgetAmount: "",
  billingCycle: "",
  purpose: "",
  quotationUrl: ""
};

function mapTask(row: DbTask): WorkspaceTask {
  const assignedAgent = agents.find(agent => agent.id === row.assigned_agent);
  return {
    id: row.id,
    title: row.title,
    division: assignedAgent?.name ?? divisionLabels[row.division_id] ?? "Kantor Pusat",
    priority: priorityLabels[row.priority] ?? row.priority,
    status: taskStatusLabels[row.status] ?? row.status
  };
}

function mapApprovalStatus(status: string): ApprovalStatus {
  if (status === "approved") return "Disetujui";
  if (status === "rejected") return "Ditolak";
  return "Menunggu";
}

function mapApproval(row: DbApproval): ApprovalRequest {
  const raw = row.details && typeof row.details === "object"
    ? row.details as Partial<ApprovalDetails>
    : {};
  const category = row.category === "Publikasi eksternal" ? "Publikasi eksternal" : "Pengeluaran";
  return {
    id: row.id,
    title: row.title,
    category,
    owner: row.requester_label || "4G Central AI",
    status: mapApprovalStatus(row.status),
    risk: row.risk_level === "Sedang" ? "Sedang" : "Tinggi",
    summary: row.summary || "Permintaan menunggu pemeriksaan Founder.",
    requestedAt: row.created_at,
    details: {
      ...emptyDetails,
      ...raw,
      draftUrl: raw.draftUrl ?? "",
      channel: raw.channel ?? "",
      targetAudience: raw.targetAudience ?? "",
      plannedPublishAt: raw.plannedPublishAt ?? "",
      rightsConfirmed: raw.rightsConfirmed === true,
      provider: raw.provider ?? "",
      budgetAmount: raw.budgetAmount ?? "",
      billingCycle: raw.billingCycle ?? "",
      purpose: raw.purpose ?? "",
      quotationUrl: raw.quotationUrl ?? ""
    },
    decisionNote: row.decision_note || "",
    decidedAt: row.decided_at ?? undefined
  };
}

function auditActionLabel(action: string) {
  switch (action) {
    case "approval_created": return "Permintaan dibuat";
    case "approval_decision_or_status_change": return "Status persetujuan diubah";
    case "approval_details_updated": return "Detail permintaan diperbarui";
    default: return action.replaceAll("_", " ");
  }
}

function mapAudit(row: DbAudit, approvalsById: Map<string, ApprovalRequest>, founderId: string): ApprovalAuditEntry {
  const approval = row.resource_id ? approvalsById.get(row.resource_id) : undefined;
  const metadata = row.metadata ?? {};
  const oldStatus = typeof metadata.old_status === "string" ? metadata.old_status : "";
  const newStatus = typeof metadata.new_status === "string" ? metadata.new_status : "";
  const transition = oldStatus && newStatus && oldStatus !== newStatus
    ? `Status berubah: ${oldStatus} → ${newStatus}`
    : "";
  const decisionNote = typeof metadata.decision_note === "string" ? metadata.decision_note : "";
  return {
    id: String(row.id),
    approvalId: row.resource_id ?? "",
    approvalTitle: approval?.title ?? "Permintaan persetujuan",
    action: auditActionLabel(row.action),
    note: [transition, decisionNote].filter(Boolean).join(" · "),
    actor: row.actor_id === founderId ? "Founder / CEO" : row.actor_id ? "Anggota / Sistem" : "Sistem",
    createdAt: row.created_at
  };
}

export async function loadWorkspaceData(client: SupabaseClient, founderId: string): Promise<WorkspaceData> {
  const [taskResult, approvalResult, auditResult] = await Promise.all([
    client.from("tasks")
      .select("id, title, assigned_agent, division_id, priority, status, created_at")
      .order("created_at", { ascending: false }),
    client.from("approvals")
      .select("id, title, category, details, status, requester_label, summary, risk_level, created_at, decided_at, decision_note")
      .order("created_at", { ascending: false }),
    client.from("audit_logs")
      .select("id, actor_id, action, resource_type, resource_id, metadata, created_at")
      .eq("resource_type", "approval")
      .order("created_at", { ascending: true })
  ]);

  if (taskResult.error) throw new Error(`Gagal memuat tugas: ${taskResult.error.message}`);
  if (approvalResult.error) throw new Error(`Gagal memuat persetujuan: ${approvalResult.error.message}`);
  if (auditResult.error) throw new Error(`Gagal memuat riwayat audit: ${auditResult.error.message}`);

  const tasks = ((taskResult.data ?? []) as DbTask[]).map(mapTask);
  const approvals = ((approvalResult.data ?? []) as DbApproval[]).map(mapApproval);
  const approvalsById = new Map(approvals.map(item => [item.id, item]));
  const history = ((auditResult.data ?? []) as DbAudit[])
    .map(row => mapAudit(row, approvalsById, founderId));

  return { tasks, approvals, history };
}

export async function createWorkspaceTask(
  client: SupabaseClient,
  founderId: string,
  title: string,
  agentName: string
): Promise<WorkspaceTask> {
  const agent = agents.find(item => item.name === agentName) ?? agents[0];
  const divisionIds: Record<string, string> = {
    "Kantor Pusat": "hq",
    "Digital Services": "digital",
    Technology: "technology",
    Commercial: "commercial",
    Product: "product",
    Knowledge: "knowledge",
    "Business Ventures": "ventures"
  };
  const { data, error } = await client.from("tasks").insert({
    title,
    description: "",
    assigned_agent: agent.id,
    division_id: divisionIds[agent.division] ?? "hq",
    status: "queued",
    priority: "medium",
    created_by: founderId
  }).select("id, title, assigned_agent, division_id, priority, status, created_at").single();

  if (error) throw new Error(`Tugas tidak dapat disimpan: ${error.message}`);
  return mapTask(data as DbTask);
}

export async function saveWorkspaceApprovalDetails(
  client: SupabaseClient,
  id: string,
  details: ApprovalDetails
): Promise<void> {
  const { data, error } = await client.from("approvals")
    .update({ details })
    .eq("id", id)
    .eq("status", "pending")
    .select("id")
    .maybeSingle();

  if (error) throw new Error(`Detail persetujuan tidak dapat disimpan: ${error.message}`);
  if (!data) throw new Error("Permintaan tidak ditemukan atau sudah diputuskan. Muat ulang daftar persetujuan.");
}

export async function recordWorkspaceApprovalDecision(
  client: SupabaseClient,
  founderId: string,
  id: string,
  decision: "approved" | "rejected",
  note: string
): Promise<void> {
  const decidedAt = new Date().toISOString();
  const { data, error } = await client.from("approvals")
    .update({
      status: decision,
      decided_by: founderId,
      decision_note: note,
      decided_at: decidedAt
    })
    .eq("id", id)
    .eq("status", "pending")
    .select("id")
    .maybeSingle();

  if (error) throw new Error(`Keputusan tidak dapat dicatat: ${error.message}`);
  if (!data) throw new Error("Permintaan tidak ditemukan atau sudah diputuskan. Muat ulang daftar persetujuan.");
}


export async function createWorkspaceApprovalRequest(
  client: SupabaseClient,
  founderId: string,
  request: { title: string; category: "Publikasi eksternal" | "Pengeluaran"; owner: string; summary: string; risk: "Sedang" | "Tinggi" }
): Promise<ApprovalRequest> {
  const { data, error } = await client.from("approvals").insert({
    title: request.title.trim(),
    category: request.category,
    details: emptyDetails,
    status: "pending",
    requested_by: founderId,
    requester_label: request.owner.trim(),
    summary: request.summary.trim(),
    risk_level: request.risk
  }).select("id, title, category, details, status, requester_label, summary, risk_level, created_at, decided_at, decision_note").single();

  if (error) throw new Error(`Permintaan persetujuan tidak dapat dibuat: ${error.message}`);
  return mapApproval(data as DbApproval);
}
