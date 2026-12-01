// Paddle webhook (Supabase Edge Function "paddle-webhook").
//
// Paddle calls this address when a subscription starts, renews, changes or ends. The function checks Paddle's
// signature (secret PADDLE_WEBHOOK_SECRET), then writes the subscription to public.subscriptions for the account
// named in the checkout's custom data ({ user_id }). Older events never overwrite newer ones, and a late event of an
// older subscription (for example "canceled") never overwrites a newer running one.
// Deploy: paste into the function "paddle-webhook" in the dashboard, Deploy, and switch "Verify JWT" OFF for this
// function only (Paddle sends no Supabase token; the Paddle signature is the authentication).
// The service-role key is used only to write public.subscriptions.
// Set up: docs/SETUP.md, section "Subscriptions with Paddle".
import { createClient } from "npm:@supabase/supabase-js@2";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_BODY_CHARS = 200000;

function namedKey(envName: string, fallbackEnv: string) {
  try {
    const all = JSON.parse(Deno.env.get(envName) || "{}");
    if (all && all.default) return all.default as string;
  } catch { /* not set */ }
  return Deno.env.get(fallbackEnv) || "";
}

// ---- pure logic (no Deno, no network): tested by tests/edge-functions.test.mjs, which extracts this block ----
// BEGIN PURE
const MAX_AGE_SECONDS = 300;
const LIVE = ["active", "trialing", "past_due", "paused"];

async function hmacHex(secret: string, text: string) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(text));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

// Compares every character (no early exit on the first difference). Length is not secret: a SHA-256 hex digest.
function sameText(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/** Paddle-Signature: "ts=1671552777;h1=abc..." (h1 may appear more than once while a secret is being rotated). */
async function validSignature(header: string, raw: string, secret: string, nowMs = Date.now()) {
  const parts = header.split(";").map((p) => { const i = p.indexOf("="); return i < 0 ? [p.trim(), ""] : [p.slice(0, i).trim(), p.slice(i + 1).trim()]; });
  const ts = (parts.find(([k]) => k === "ts") || [])[1];
  const sigs = parts.filter(([k]) => k === "h1").map(([, v]) => v);
  if (!ts || !/^[0-9]{1,12}$/.test(ts) || !sigs.length) return false;
  // Number("abc") is NaN and NaN > 300 is false: the format check above makes sure the age check really runs.
  if (Math.abs(nowMs / 1000 - Number(ts)) > MAX_AGE_SECONDS) return false;
  const want = await hmacHex(secret, `${ts}:${raw}`);
  let ok = false;
  for (const sg of sigs) if (sameText(sg, want)) ok = true; // no early exit
  return ok;
}

/**
 * Should the incoming subscription event replace what is stored for the user?
 * - An older event (by Paddle's occurred_at) never replaces a newer one.
 * - Events of another, older subscription of the same user: a late "canceled" (or any non-running status) of subscription A
 *   must not overwrite a running subscription B. A running status of a different subscription replaces it
 *   (newest event wins), because the row holds one subscription per user.
 */
function shouldApply(existing: { event_time?: string | null; status?: string | null; paddle_subscription_id?: string | null } | null, row: { event_time: string; status: string; paddle_subscription_id: string | null }) {
  if (!existing) return true;
  const have = Date.parse(existing.event_time || "");
  const got = Date.parse(row.event_time);
  if (Number.isFinite(have) && Number.isFinite(got) && have > got) return false;
  const other = !!existing.paddle_subscription_id && !!row.paddle_subscription_id && existing.paddle_subscription_id !== row.paddle_subscription_id;
  if (other && LIVE.includes(String(existing.status)) && !LIVE.includes(row.status)) return false;
  return true;
}
// END PURE

const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return reply(405, { error: "method" });
  const secret = Deno.env.get("PADDLE_WEBHOOK_SECRET");
  if (!secret) return reply(503, { error: "not_configured" });
  const declared = Number(req.headers.get("content-length") || 0);
  if (declared > MAX_BODY_CHARS * 4) return reply(413, { error: "too_large" });
  const raw = await req.text();
  if (raw.length > MAX_BODY_CHARS) return reply(413, { error: "too_large" });
  if (!(await validSignature(req.headers.get("paddle-signature") || "", raw, secret))) return reply(401, { error: "signature" });

  let event: any;
  try { event = JSON.parse(raw); } catch { return reply(400, { error: "body" }); }
  const type = String(event.event_type || "");
  // Only subscription events change access. Others (transactions, customers) are acknowledged and ignored.
  if (!type.startsWith("subscription.")) return reply(200, { ok: true, ignored: type });

  const s = event.data || {};
  const userId = s.custom_data && s.custom_data.user_id;
  if (!userId || !UUID.test(userId)) return reply(200, { ok: true, ignored: "no user_id in custom_data" });

  const item = (s.items && s.items[0]) || {};
  const interval = item.price && item.price.billing_cycle && item.price.billing_cycle.interval;
  const row = {
    user_id: userId,
    status: String(s.status || "canceled"),
    plan: interval === "year" ? "year" : interval === "month" ? "month" : null,
    paddle_subscription_id: s.id || null,
    paddle_customer_id: s.customer_id || null,
    current_period_end: (s.current_billing_period && s.current_billing_period.ends_at) || null,
    trial_end: (item.trial_dates && item.trial_dates.ends_at) || null,
    cancel_at: s.scheduled_change && s.scheduled_change.action === "cancel" ? s.scheduled_change.effective_at : null,
    event_time: Number.isFinite(Date.parse(event.occurred_at)) ? new Date(event.occurred_at).toISOString() : new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };

  const admin = createClient(Deno.env.get("SUPABASE_URL") || "", namedKey("SUPABASE_SECRET_KEYS", "SUPABASE_SERVICE_ROLE_KEY"), { auth: { persistSession: false } });
  // Read, decide, then write only if the row is still the one that was read (optimistic lock on event_time), so two
  // events arriving together cannot overwrite each other. Up to 3 tries.
  for (let attempt = 0; attempt < 3; attempt++) {
    const { data: existing, error: readError } = await admin.from("subscriptions").select("event_time, status, paddle_subscription_id").eq("user_id", userId).maybeSingle();
    if (readError) return reply(500, { error: "db" });
    if (!shouldApply(existing, row)) return reply(200, { ok: true, ignored: "older or superseded event" });
    if (!existing) {
      const { error } = await admin.from("subscriptions").insert(row);
      if (!error) return reply(200, { ok: true });
      // A user_id that is not an account (deleted, or wrong) cannot be stored; Paddle should not retry it forever.
      if (/foreign key/i.test(error.message)) return reply(200, { ok: true, ignored: "unknown account" });
      if (error.code === "23505") continue; // another event inserted first: decide again
      return reply(500, { error: "db" });
    }
    const upd = admin.from("subscriptions").update(row).eq("user_id", userId);
    const { data: done, error } = await (existing.event_time ? upd.eq("event_time", existing.event_time) : upd.is("event_time", null)).select("user_id");
    if (error) return reply(500, { error: "db" });
    if (done && done.length) return reply(200, { ok: true });
  }
  return reply(500, { error: "busy" }); // Paddle retries
});
