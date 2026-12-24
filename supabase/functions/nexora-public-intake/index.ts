const ALLOWED_ORIGINS = new Set(["https://4g-nexora-group.github.io"]);
const MAX_BODY_BYTES = 12_000;

function env(name: string): string {
  return Deno.env.get(name)?.trim() ?? "";
}

function corsHeaders(origin: string): HeadersInit {
  const headers: Record<string, string> = {
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin",
  };
  if (ALLOWED_ORIGINS.has(origin)) headers["Access-Control-Allow-Origin"] = origin;
  return headers;
}

function jsonResponse(body: Record<string, unknown>, status: number, origin: string): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders(origin), "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

function text(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function escapeRegex(value: string): string {
  return value.replace(/[-/\\^$*+?.()|[\]{}]/g, "\\$&");
}

function redactMessage(message: string, name: string, company: string, email: string, phone: string): string {
  let result = message;
  for (const value of [name, company, email, phone]) {
    if (value.trim().length >= 3) {
      result = result.replace(new RegExp(escapeRegex(value.trim()), "gi"), "[data kontak disamarkan]");
    }
  }
  result = result
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[email disamarkan]")
    .replace(/\b(?:NIK|No\.?\s*KTP|Nomor\s*KTP|NPWP|Nomor\s*Identitas)\b\s*[:=]?\s*[A-Z0-9./-]{6,}/gi, "[nomor identitas disamarkan]")
    .replace(/\b\d{16}\b/g, "[nomor identitas disamarkan]")
    .replace(/\+?\d[\d\s().-]{7,}\d/g, "[nomor disamarkan]")
    .replace(/\b(alamat|address|domisili)\b\s*[:=]\s*[^;\n]+/gi, "$1: [alamat disamarkan]")
    .replace(/\b(password|kata sandi|api[_ -]?key|token|secret|nomor rekening|no\.? rekening|account number)\b\s*[:=]?\s*\S+/gi, "$1: [informasi disamarkan]");
  return result.trim().length >= 10 ? result.trim() : "Ringkasan kebutuhan disamarkan karena memuat data kontak.";
}

async function hashClientIp(ip: string, secret: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(ip));
  return Array.from(new Uint8Array(signature)).map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function rpc(name: string, args: Record<string, unknown>, url: string, serviceKey: string): Promise<unknown> {
  const response = await fetch(url + "/rest/v1/rpc/" + name, {
    method: "POST",
    headers: {
      "apikey": serviceKey,
      "Authorization": "Bearer " + serviceKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(args),
    signal: AbortSignal.timeout(8_000),
  });
  const body = await response.text();
  if (!response.ok) throw new Error("crm_rpc_" + name + "_http_" + response.status);
  if (!body) return null;
  try { return JSON.parse(body); } catch { return body; }
}

Deno.serve(async (request: Request) => {
  const origin = request.headers.get("origin") ?? "";
  if (request.method === "OPTIONS") {
    if (!ALLOWED_ORIGINS.has(origin)) return new Response("Origin not allowed", { status: 403 });
    return new Response("ok", { headers: corsHeaders(origin) });
  }
  if (request.method !== "POST") return jsonResponse({ ok: false, error: "method_not_allowed" }, 405, origin);
  if (!ALLOWED_ORIGINS.has(origin)) return jsonResponse({ ok: false, error: "origin_not_allowed" }, 403, origin);
  if (!(request.headers.get("content-type") ?? "").toLowerCase().includes("application/json")) {
    return jsonResponse({ ok: false, error: "content_type_not_supported" }, 415, origin);
  }

  const supabaseUrl = env("SUPABASE_URL");
  const serviceKey = env("SUPABASE_SERVICE_ROLE_KEY") || env("SUPABASE_SECRET_KEY");
  if (!supabaseUrl || !serviceKey) return jsonResponse({ ok: false, error: "service_not_configured" }, 503, origin);

  try {
    const declaredLength = Number(request.headers.get("content-length") ?? "0");
    if (declaredLength > MAX_BODY_BYTES) return jsonResponse({ ok: false, error: "payload_too_large" }, 413, origin);
    const rawBody = await request.arrayBuffer();
    if (rawBody.byteLength > MAX_BODY_BYTES) return jsonResponse({ ok: false, error: "payload_too_large" }, 413, origin);

    let payload: Record<string, unknown>;
    try { payload = JSON.parse(new TextDecoder().decode(rawBody)); }
    catch { return jsonResponse({ ok: false, error: "invalid_json" }, 400, origin); }

    const requestId = text(payload.request_id, 64);
    const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    if (!uuidPattern.test(requestId)) return jsonResponse({ ok: false, error: "invalid_request_id" }, 400, origin);

    const contactName = text(payload.contact_name, 80);
    const companyName = text(payload.company_name, 100);
    const contactEmail = text(payload.contact_email, 120).toLowerCase();
    const contactPhone = text(payload.contact_phone, 30);
    const serviceInterest = text(payload.service_interest, 150);
    const budgetRange = text(payload.budget_range, 80) || "Belum ditentukan";
    const rawMessage = text(payload.message, 1500);
    const sourcePath = text(payload.source_path, 200) || "/";
    const requestType = text(payload.request_type, 40) || "service_inquiry";

    if (text(payload.website, 200)) {
      return jsonResponse({ ok: true, request_id: requestId, status: "received" }, 202, origin);
    }
    if (payload.privacy_consent !== true) return jsonResponse({ ok: false, error: "consent_required" }, 400, origin);
    if (contactName.length < 2 || serviceInterest.length < 2 || rawMessage.length < 10) {
      return jsonResponse({ ok: false, error: "required_fields_missing" }, 400, origin);
    }
    if (requestType !== "service_inquiry" && requestType !== "general_question") {
      return jsonResponse({ ok: false, error: "invalid_request_type" }, 400, origin);
    }
    if (contactEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail)) {
      return jsonResponse({ ok: false, error: "invalid_email" }, 400, origin);
    }
    const phoneDigits = contactPhone.replace(/\D/g, "");
    if (contactPhone && (phoneDigits.length < 8 || phoneDigits.length > 16)) {
      return jsonResponse({ ok: false, error: "invalid_phone" }, 400, origin);
    }
    if (!contactEmail && !contactPhone) return jsonResponse({ ok: false, error: "contact_required" }, 400, origin);
    if (!sourcePath.startsWith("/")) return jsonResponse({ ok: false, error: "invalid_source_path" }, 400, origin);

    const ip = (request.headers.get("cf-connecting-ip") || request.headers.get("x-real-ip") ||
      request.headers.get("x-forwarded-for")?.split(",")[0] || "unknown").trim().slice(0, 100);
    const ipHash = await hashClientIp(ip, serviceKey);
    const allowed = await rpc("claim_crm_intake_slot", { p_ip_hash: ipHash }, supabaseUrl, serviceKey);
    if (allowed !== true) return jsonResponse({ ok: false, error: "rate_limit_exceeded" }, 429, origin);

    const redactedMessage = redactMessage(rawMessage, contactName, companyName, contactEmail, contactPhone);
    await rpc("store_crm_public_inquiry", {
      p_request_id: requestId,
      p_request_type: requestType,
      p_service_interest: serviceInterest,
      p_budget_range: budgetRange,
      p_message_redacted: redactedMessage,
      p_source_path: sourcePath,
      p_contact_name: contactName,
      p_company_name: companyName,
      p_contact_email: contactEmail,
      p_contact_phone: contactPhone,
      p_raw_message: rawMessage,
    }, supabaseUrl, serviceKey);

    // Auto-trigger one internal Sales AI draft. The worker receives only inquiry_id and fetches redacted CRM fields.
    try {
      const settingsResponse = await fetch(supabaseUrl + "/rest/v1/agent_automation_settings?id=eq.true&select=auto_sales_on_new_inquiry", {
        headers: { apikey: serviceKey, Authorization: "Bearer " + serviceKey },
        signal: AbortSignal.timeout(5_000),
      });
      if (settingsResponse.ok) {
        const settings = await settingsResponse.json();
        if (settings?.[0]?.auto_sales_on_new_inquiry === true) {
          const inquiryResponse = await fetch(supabaseUrl + "/rest/v1/crm_inquiries?request_id=eq." + encodeURIComponent(requestId) + "&select=id,ai_analysis_status&limit=1", {
            headers: { apikey: serviceKey, Authorization: "Bearer " + serviceKey },
            signal: AbortSignal.timeout(5_000),
          });
          if (!inquiryResponse.ok) throw new Error("crm_inquiry_lookup_failed");
          const inquiries = await inquiryResponse.json();
          const inquiryId = inquiries?.[0]?.id;
          if (inquiryId && inquiries[0].ai_analysis_status === "not_started") {
            const claimResponse = await fetch(supabaseUrl + "/rest/v1/crm_inquiries?id=eq." + encodeURIComponent(inquiryId) + "&ai_analysis_status=eq.not_started", {
              method: "PATCH",
              headers: { apikey: serviceKey, Authorization: "Bearer " + serviceKey, "Content-Type": "application/json", Prefer: "return=representation" },
              body: JSON.stringify({ ai_analysis_status: "queued", ai_requested_at: new Date().toISOString(), ai_error: "" }),
              signal: AbortSignal.timeout(5_000),
            });
            if (!claimResponse.ok) throw new Error("crm_inquiry_queue_failed");
            const claimed = await claimResponse.json();
            if (claimed?.length) {
              const dispatch = async () => {
                try {
                  const response = await fetch(supabaseUrl + "/functions/v1/nexora-agent-orchestrator", {
                    method: "POST",
                    headers: { apikey: serviceKey, Authorization: "Bearer " + serviceKey, "Content-Type": "application/json" },
                    body: JSON.stringify({ mode: "internal_crm_inquiry", inquiry_id: inquiryId }),
                    signal: AbortSignal.timeout(12_000),
                  });
                  const result = await response.json().catch(() => ({}));
                  if (!response.ok || result?.error || result?.ok === false) throw new Error(String(result?.error || "orchestrator_http_" + response.status).slice(0, 300));
                } catch (dispatchError) {
                  const message = dispatchError instanceof Error ? dispatchError.message : "dispatch_failed";
                  console.error("crm-sales-ai-dispatch", message);
                  try {
                    await fetch(supabaseUrl + "/rest/v1/crm_inquiries?id=eq." + encodeURIComponent(inquiryId), {
                      method: "PATCH",
                      headers: { apikey: serviceKey, Authorization: "Bearer " + serviceKey, "Content-Type": "application/json" },
                      body: JSON.stringify({ ai_analysis_status: "failed", ai_error: "Pemicu AI gagal: " + message.slice(0, 500), ai_completed_at: new Date().toISOString() }),
                    });
                    const founders = await fetch(supabaseUrl + "/rest/v1/profiles?role=eq.founder&select=id&limit=1", {
                      headers: { apikey: serviceKey, Authorization: "Bearer " + serviceKey },
                    }).then((response) => response.json());
                    if (founders?.[0]?.id) await fetch(supabaseUrl + "/rest/v1/founder_notifications", {
                      method: "POST",
                      headers: { apikey: serviceKey, Authorization: "Bearer " + serviceKey, "Content-Type": "application/json" },
                      body: JSON.stringify([{ recipient_id: founders[0].id, notification_type: "crm_sales_ai_failed", title: "Analisis otomatis belum berjalan", body: "Permintaan tetap tersimpan di CRM. " + message.slice(0, 180), channel_id: "commercial" }]),
                    });
                  } catch { /* inquiry remains visible to Founder even if notification delivery fails */ }
                }
              };
              // @ts-ignore Supabase Edge Runtime provides waitUntil for bounded dispatch.
              EdgeRuntime.waitUntil(dispatch());
            }
          }
        }
      } else {
        console.error("crm-sales-ai-settings", "automation_settings_lookup_failed");
      }
    } catch (automationError) {
      console.error("crm-sales-ai-enqueue", automationError instanceof Error ? automationError.message : "enqueue_failed");
    }

    return jsonResponse({
      ok: true,
      request_id: requestId,
      status: "received",
      automation: "queued_if_enabled",
      message: "Permintaan diterima. Tim 4G NEXORA akan meninjau hasil analisis internal.",
    }, 200, origin);
  } catch (error) {
    console.error("nexora-public-intake", error instanceof Error ? error.message : "unknown_error");
    return jsonResponse({ ok: false, error: "request_not_processed" }, 500, origin);
  }
});
