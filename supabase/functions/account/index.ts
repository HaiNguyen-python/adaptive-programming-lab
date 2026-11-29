// Account actions that need server rights (Supabase Edge Function "account").
//
//   POST { action: "portal" }  -> { url }  a Paddle customer-portal link to manage or cancel the subscription
//   POST { action: "delete" }  -> { ok }   cancels a running Paddle subscription at once, then deletes the account
//                                          and everything stored for it (progress, tutor usage, subscription row)
// The caller must be signed in (their Supabase Auth token is checked here).
// Secrets: PADDLE_API_KEY, PADDLE_ENV ("sandbox" or "production", default "production").
import { createClient } from "npm:@supabase/supabase-js@2";

const ALLOWED_ORIGINS = ["https://hainguyen-python.github.io", "http://localhost:8140", "http://127.0.0.1:8140"];

function cors(origin: string) {
  return {
    "Access-Control-Allow-Origin": ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0],
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
}

function namedKey(envName: string, fallbackEnv: string) {
  try {
    const all = JSON.parse(Deno.env.get(envName) || "{}");
    if (all && all.default) return all.default as string;
  } catch { /* not set */ }
  return Deno.env.get(fallbackEnv) || "";
}

const paddleBase = () => (Deno.env.get("PADDLE_ENV") === "sandbox" ? "https://sandbox-api.paddle.com" : "https://api.paddle.com");

async function paddle(path: string, body: unknown) {
  const key = Deno.env.get("PADDLE_API_KEY");
  if (!key) return { ok: false, status: 503, json: { error: "not_configured" } };
  const res = await fetch(`${paddleBase()}${path}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return { ok: res.ok, status: res.status, json: await res.json().catch(() => ({})) };
}

Deno.serve(async (req: Request) => {
  const headers = { ...cors(req.headers.get("origin") || ""), "Content-Type": "application/json" };
  const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers });
  if (req.method === "OPTIONS") return new Response("ok", { headers });
  if (req.method !== "POST") return reply(405, { error: "method" });

  const token = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  const url = Deno.env.get("SUPABASE_URL") || "";
  if (!token) return reply(401, { error: "signin" });
  const users = createClient(url, namedKey("SUPABASE_PUBLISHABLE_KEYS", "SUPABASE_ANON_KEY"), { auth: { persistSession: false } });
  const { data: who, error: authError } = await users.auth.getUser(token);
  if (authError || !who || !who.user) return reply(401, { error: "signin" });
  const userId = who.user.id;

  let body: { action?: string };
  try { body = await req.json(); } catch { return reply(400, { error: "body" }); }
  const admin = createClient(url, namedKey("SUPABASE_SECRET_KEYS", "SUPABASE_SERVICE_ROLE_KEY"), { auth: { persistSession: false } });
  const { data: sub } = await admin.from("subscriptions").select("*").eq("user_id", userId).maybeSingle();

  if (body.action === "portal") {
    if (!sub || !sub.paddle_customer_id) return reply(404, { error: "no_subscription" });
    const r = await paddle(`/customers/${sub.paddle_customer_id}/portal-sessions`, { subscription_ids: sub.paddle_subscription_id ? [sub.paddle_subscription_id] : [] });
    if (!r.ok) return reply(r.status === 503 ? 503 : 502, { error: r.status === 503 ? "not_configured" : "paddle" });
    const urls = (r.json.data && r.json.data.urls) || {};
    const overview = urls.general && urls.general.overview;
    if (!overview) return reply(502, { error: "paddle" });
    return reply(200, { url: overview });
  }

  if (body.action === "delete") {
    // A running subscription is cancelled first, so nobody keeps paying for an account that no longer exists.
    if (sub && sub.paddle_subscription_id && ["active", "trialing", "past_due", "paused"].includes(sub.status)) {
      const r = await paddle(`/subscriptions/${sub.paddle_subscription_id}/cancel`, { effective_from: "immediately" });
      if (!r.ok) return reply(502, { error: "cancel_failed" });
    }
    const { error } = await admin.auth.admin.deleteUser(userId);
    if (error) return reply(500, { error: "delete_failed" });
    return reply(200, { ok: true });
  }

  return reply(400, { error: "action" });
});
