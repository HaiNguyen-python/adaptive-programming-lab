// Account actions of Adaptive Programming Lab (coding.haiedutech.com) that need server rights
// (HaiEduTech Edge Function "codelab-account"). Accounts are shared with HaiEduTech.
//
//   POST { action: "portal" }  -> { url }  a Paddle customer-portal link to manage or cancel the subscription
//   POST { action: "delete" }  -> { ok }   cancels a running Paddle subscription at once, then deletes everything the
//                                          coding app stores for the user (codelab_* rows). The shared HaiEduTech
//                                          account itself is kept.
// The caller must be signed in (their Supabase Auth token is verified with Supabase Auth, which rejects expired or
// revoked tokens). The account acted on is always the one in the token, never a field of the request.
// Delete is safe to repeat: a subscription that Paddle already ended (or does not know) does not block it, and an
// account that is already gone is reported as done.
// Secrets: PADDLE_API_KEY, PADDLE_ENV ("sandbox" or "production", default "production").
import { createClient } from "npm:@supabase/supabase-js@2";

const ALLOWED_ORIGINS = ["https://coding.haiedutech.com", "https://hainguyen-python.github.io", "http://localhost:8140", "http://127.0.0.1:8140"];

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

async function paddle(path: string, body?: unknown) {
  const key = Deno.env.get("PADDLE_API_KEY");
  if (!key) return { ok: false, status: 503, json: { error: "not_configured" } as any };
  try {
    const res = await fetch(`${paddleBase()}${path}`, {
      method: body === undefined ? "GET" : "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(15000),
    });
    return { ok: res.ok, status: res.status, json: (await res.json().catch(() => ({}))) as any };
  } catch {
    return { ok: false, status: 504, json: {} as any };
  }
}

const LIVE = ["active", "trialing", "past_due", "paused"];

/**
 * Cancel every running subscription of this account at Paddle. Returns false when one could not be cancelled
 * (the caller then keeps the account). A subscription that is already cancelled, or that Paddle no longer knows,
 * counts as cancelled (stale state in our table must not block deleting an account).
 */
async function cancelAtPaddle(userId: string, email: string | undefined, sub: any): Promise<boolean> {
  const ids = new Set<string>();
  if (sub && sub.paddle_subscription_id && LIVE.includes(sub.status)) ids.add(sub.paddle_subscription_id);
  // A purchase whose webhook has not arrived yet leaves no row: look for it at Paddle by the account's email.
  if (!sub && email && Deno.env.get("PADDLE_API_KEY")) {
    const c = await paddle(`/customers?email=${encodeURIComponent(email)}`);
    if (!c.ok) return false;
    for (const cust of (c.json.data || []).slice(0, 5)) {
      const s = await paddle(`/subscriptions?customer_id=${encodeURIComponent(cust.id)}&status=active,trialing,past_due,paused`);
      if (!s.ok) return false;
      for (const x of s.json.data || []) if (x.custom_data && x.custom_data.user_id === userId) ids.add(x.id);
    }
  }
  for (const id of ids) {
    const r = await paddle(`/subscriptions/${encodeURIComponent(id)}/cancel`, { effective_from: "immediately" });
    if (r.ok) continue;
    // Not accepted: maybe it is already cancelled or gone. Ask Paddle for its real state.
    const now = await paddle(`/subscriptions/${encodeURIComponent(id)}`);
    if (now.status === 404 || (now.ok && now.json.data && now.json.data.status === "canceled")) continue;
    return false;
  }
  return true;
}

Deno.serve(async (req: Request) => {
  const headers = { ...cors(req.headers.get("origin") || ""), "Content-Type": "application/json" };
  const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers });
  if (req.method === "OPTIONS") return new Response("ok", { headers });
  if (req.method !== "POST") return reply(405, { error: "method" });
  const origin = req.headers.get("origin");
  if (origin && !ALLOWED_ORIGINS.includes(origin)) return reply(403, { error: "origin" });

  const token = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  const url = Deno.env.get("SUPABASE_URL") || "";
  if (!token) return reply(401, { error: "signin" });
  const users = createClient(url, namedKey("SUPABASE_PUBLISHABLE_KEYS", "SUPABASE_ANON_KEY"), { auth: { persistSession: false } });
  const { data: who, error: authError } = await users.auth.getUser(token);
  if (authError || !who || !who.user) return reply(401, { error: "signin" });
  const userId = who.user.id;

  if (who.user.is_anonymous) return reply(401, { error: "signin" });
  let body: { action?: string };
  try { body = await req.json(); } catch { return reply(400, { error: "body" }); }
  if (!body || typeof body !== "object") return reply(400, { error: "body" });
  const admin = createClient(url, namedKey("SUPABASE_SECRET_KEYS", "SUPABASE_SERVICE_ROLE_KEY"), { auth: { persistSession: false } });
  const { data: sub } = await admin.from("codelab_subscriptions").select("status, paddle_customer_id, paddle_subscription_id").eq("user_id", userId).maybeSingle();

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
    if (!(await cancelAtPaddle(userId, who.user.email, sub))) return reply(502, { error: "cancel_failed" });
    // The account is shared with HaiEduTech, so only the coding app's data is removed (as the user, through RLS-safe RPC).
    const asUser = createClient(url, namedKey("SUPABASE_PUBLISHABLE_KEYS", "SUPABASE_ANON_KEY"), {
      auth: { persistSession: false },
      global: { headers: { Authorization: `Bearer ${token}` } },
    });
    const { error } = await asUser.rpc("codelab_delete_my_data");
    if (error) { console.error("delete coding data failed", error.code ?? ""); return reply(500, { error: "delete_failed" }); }
    return reply(200, { ok: true });
  }

  return reply(400, { error: "action" });
});
