import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const ALLOWED_ORIGINS = new Set(["https://4g-nexora-group.github.io"]);
const MAX_BODY_BYTES = 12_000;
const WINDOW_LIMIT = 5;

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
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function redactMessage(message: string, name: string, company: string, email: string, phone: string): string {
  let result = message;
  for (const value of [name, company, email, phone]) {
    if (value.trim().length >= 3) {
      result = result.replace(new RegExp(escapeRegex(value.trim()), "gi"), "[data kontak disamarkan]");
    }
  }
  result = result
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\\.[A-Z]{2,}/gi, "[email disamarkan]")
    .replace(/\\+?\\d[\\d\\s().-]{7,}\\d/g, "[nomor disamarkan]")
    .replace(/\\b(password|kata sandi|api[_ -]?key|token|secret|nomor rekening)\\b\\s*[:=]?\\s*\\S+/gi, "$1: [informasi disamarkan]");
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

    if (payload.website && text(payload.website, 200)) {
      return jsonResponse({ ok: true, request_id: requestId, status: "received" }, 202, origin);
    }
    if (payload.privacy_consent !== true) return jsonResponse({ ok: false, error: "consent_required" }, 400, origin);
    if (contactName.length < 2 || serviceInterest.length < 2 || rawMessage.length < 10) {
      return jsonResponse({ ok: false, error: "required_fields_missing" }, 400, origin);
    }
    if (requestType !== "service_inquiry" && requestType !== "general_question") {
      return jsonResponse({ ok: false, error: "invalid_request_type" }, 400, origin);
    }
    if (contactEmail && !/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(contactEmail)) {
      return jsonResponse({ ok: false, error: "invalid_email" }, 400, origin);
    }
    const phoneDigits = contactPhone.replace(/\\D/g, "");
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

    return jsonResponse({
      ok: true,
      request_id: requestId,
      status: "received",
      message: "Permintaan telah diterima dan akan ditinjau oleh tim 4G NEXORA.",
    }, 200, origin);
  } catch (error) {
    console.error("nexora-public-intake", error instanceof Error ? error.message : "unknown_error");
    return jsonResponse({ ok: false, error: "request_not_processed" }, 500, origin);
  }
});
