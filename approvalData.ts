export type ApprovalStatus = "Menunggu" | "Disetujui" | "Ditolak" | "Disetujui (simulasi)" | "Ditolak (simulasi)";
export type ApprovalCategory = "Publikasi eksternal" | "Pengeluaran";
export type NewApprovalRequest = {
  title: string;
  category: ApprovalCategory;
  owner: string;
  summary: string;
  risk: "Sedang" | "Tinggi";
};

export type ApprovalDetails = {
  // Publikasi eksternal
  draftUrl: string;
  channel: string;
  targetAudience: string;
  plannedPublishAt: string;
  rightsConfirmed: boolean;
  // Pengeluaran / layanan berbayar
  provider: string;
  budgetAmount: string;
  billingCycle: string;
  purpose: string;
  quotationUrl: string;
};

export type ApprovalRequest = {
  id: string;
  title: string;
  category: ApprovalCategory;
  owner: string;
  status: ApprovalStatus;
  risk: "Sedang" | "Tinggi";
  summary: string;
  requestedAt: string;
  details: ApprovalDetails;
  decisionNote?: string;
  decidedAt?: string;
};

export type ApprovalAuditEntry = {
  id: string;
  approvalId: string;
  approvalTitle: string;
  action: string;
  note: string;
  actor: string;
  createdAt: string;
};

export const emptyApprovalDetails: ApprovalDetails = {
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

export const initialApprovals: ApprovalRequest[] = [
  {
    id: "APR-001",
    title: "Persetujuan publikasi konten resmi",
    category: "Publikasi eksternal",
    owner: "4G Media Studio AI",
    status: "Menunggu",
    risk: "Tinggi",
    summary: "Permintaan contoh untuk meninjau materi komunikasi resmi sebelum dipublikasikan ke kanal eksternal.",
    requestedAt: "2026-12-05T09:00:00+07:00",
    details: { ...emptyApprovalDetails }
  },
  {
    id: "APR-002",
    title: "Persetujuan penggunaan layanan berbayar",
    category: "Pengeluaran",
    owner: "4G Cloud AI",
    status: "Menunggu",
    risk: "Tinggi",
    summary: "Permintaan contoh untuk mengevaluasi langganan layanan digital yang berpotensi menimbulkan biaya berulang.",
    requestedAt: "2026-12-05T09:05:00+07:00",
    details: { ...emptyApprovalDetails }
  }
];

export const APPROVALS_STORAGE_KEY = "4g-nexora-approvals-v2";
export const APPROVAL_AUDIT_STORAGE_KEY = "4g-nexora-approval-audit-v2";
