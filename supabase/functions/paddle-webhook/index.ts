// Paddle webhook (Supabase Edge Function "paddle-webhook").
//
// Paddle calls this address when a subscription starts, renews, changes or ends. The function checks Paddle's
// signature (secret PADDLE_WEBHOOK_SECRET), then writes the subscription to public.subscriptions for the account
// named in the checkout's custom data ({ user_id }). Older events never overwrite newer ones.
// Set up: docs/SETUP.md, section "Subscriptions with Paddle".
import { createClient } from "npm:@supabase/supabase-js@2";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_AGE_SECONDS = 300;

function namedKey(envName: string, fallbackEnv: string) {
  try {
    const all = JSON.parse(Deno.env.get(envName) || "{}");
    if (all && all.default) return all.default as string;
  } catch { /* not set */ }
  return Deno.env.get(fallbackEnv) || "";
}

async function hmacHex(secret: string, text: string) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(text));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function sameText(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/** Paddle-Signature: "ts=1671552777;h1=abc..." (h1 may appear more than once while a secret is being rotated). */
async function validSignature(header: string, raw: string, secret: string) {
  const parts = header.split(";").map((p) => p.split("="));
  const ts = (parts.find(([k]) => k === "ts") || [])[1];
  const sigs = parts.filter(([k]) => k === "h1").map(([, v]) => v);
  if (!ts || !sigs.length) return false;
  if (Math.abs(Date.now() / 1000 - Number(ts)) > MAX_AGE_SECONDS) return false;
  const want = await hmacHex(secret, `${ts}:${raw}`);
  return sigs.some((s) => sameText(s, want));
}

const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return reply(405, { error: "method" });
  const secret = Deno.env.get("PADDLE_WEBHOOK_SECRET");
  if (!secret) return reply(503, { error: "not_configured" });
  const raw = await req.text();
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
    event_time: event.occurred_at || new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };

  const admin = createClient(Deno.env.get("SUPABASE_URL") || "", namedKey("SUPABASE_SECRET_KEYS", "SUPABASE_SERVICE_ROLE_KEY"), { auth: { persistSession: false } });
  const { data: existing } = await admin.from("subscriptions").select("event_time").eq("user_id", userId).maybeSingle();
  if (existing && Date.parse(existing.event_time) > Date.parse(row.event_time)) return reply(200, { ok: true, ignored: "older event" });
  const { error } = await admin.from("subscriptions").upsert(row, { onConflict: "user_id" });
  if (error) {
    // A user_id that is not an account (deleted, or wrong) cannot be stored; Paddle should not retry it forever.
    if (/foreign key/i.test(error.message)) return reply(200, { ok: true, ignored: "unknown account" });
    return reply(500, { error: "db" });
  }
  return reply(200, { ok: true });
});
