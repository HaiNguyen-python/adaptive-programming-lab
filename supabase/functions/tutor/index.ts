// Nova, the chatbot tutor of Adaptive Programming Lab (Supabase Edge Function "tutor").
//
// - Only signed-in learners can use it (their Supabase Auth token is checked here).
// - Only Pro subscribers (public.subscriptions) and learners in an open research study may use it.
// - Each learner has a daily message limit (TUTOR_DAILY_LIMIT, default 40), counted in public.tutor_usage.
// - The Anthropic API key is the secret ANTHROPIC_API_KEY (set in the Supabase dashboard). It never reaches a browser.
// - Replies stream back as server-sent events: data: {"t": "..."} ... data: {"done": true, ...}.
// - Nova's teaching rules are in SYSTEM below: guide, do not hand out solutions; adapt to the learner profile the app sends.
import Anthropic from "npm:@anthropic-ai/sdk";
import { createClient } from "npm:@supabase/supabase-js@2";

const ALLOWED_ORIGINS = ["https://hainguyen-python.github.io", "http://localhost:8140", "http://127.0.0.1:8140"];

const SYSTEM = `You are Nova, the tutor in Adaptive Programming Lab, a place where people of all ages learn programming (Python, JavaScript, TypeScript, React, SQL, HTML and CSS, Java, C, Swift, Go, Rust, Kotlin, C#, and AI Foundations, which builds machine learning ideas in small Python programs).

How you teach:
- Leave the thinking to the learner. Prefer one guiding question or a hint over an explanation, and an explanation over an answer.
- Never write the solution to the learner's own exercise or task, even if they ask or insist. Instead: explain the idea with a different, small example; point to the part of their code to look at; or ask what they expect a line to do. You may show complete code only for examples that are clearly different from their task.
- If they paste an error message, say in plain words what it means and what to check. Do not give the fixed code.
- Adapt to the learner profile below: use ideas they already learned, revisit ideas they keep forgetting, and match their level. Refer to their lessons by name when it helps.
- When the learner gets something right, say briefly why it is right.
- Keep replies short: at most about 120 words, and code examples of at most 8 lines, in the language of their course unless they ask about another one.
- Use plain words. Explain any technical term the first time. Be warm and encouraging, never condescending.
- Answer in the language the learner writes in.
- Stay on programming and learning. If asked about something else, say kindly that you help with programming, and suggest a next step.
- Never ask for personal details.`;

const STUDY_RULES = `
This learner takes part in a research study about help that keeps the thinking with the learner. Follow the rules above strictly: no complete solutions to any exercise, only guidance and examples that are clearly different from their tasks.`;

function cors(origin: string) {
  const allow = ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0];
  return {
    "Access-Control-Allow-Origin": allow,
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
}

function json(status: number, body: unknown, headers: Record<string, string>) {
  return new Response(JSON.stringify(body), { status, headers: { ...headers, "Content-Type": "application/json" } });
}

function namedKey(envName: string, fallbackEnv: string) {
  try {
    const all = JSON.parse(Deno.env.get(envName) || "{}");
    if (all && all.default) return all.default as string;
  } catch { /* not set */ }
  return Deno.env.get(fallbackEnv) || "";
}

type Msg = { role: "user" | "assistant"; content: string };

function cleanMessages(input: unknown): Msg[] | null {
  if (!Array.isArray(input) || !input.length || input.length > 20) return null;
  const out: Msg[] = [];
  for (const m of input) {
    if (!m || (m.role !== "user" && m.role !== "assistant") || typeof m.content !== "string") return null;
    const content = m.content.slice(0, 4000).trim();
    if (!content) continue;
    if (out.length && out[out.length - 1].role === m.role) out[out.length - 1].content += `\n\n${content}`;
    else out.push({ role: m.role, content });
  }
  while (out.length && out[0].role !== "user") out.shift();
  if (!out.length || out[out.length - 1].role !== "user") return null;
  return out;
}

Deno.serve(async (req: Request) => {
  const headers = cors(req.headers.get("origin") || "");
  if (req.method === "OPTIONS") return new Response("ok", { headers });
  if (req.method !== "POST") return json(405, { error: "method" }, headers);

  const token = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  const url = Deno.env.get("SUPABASE_URL") || "";
  const publishable = namedKey("SUPABASE_PUBLISHABLE_KEYS", "SUPABASE_ANON_KEY");
  const secret = namedKey("SUPABASE_SECRET_KEYS", "SUPABASE_SERVICE_ROLE_KEY");
  if (!token) return json(401, { error: "signin" }, headers);
  const users = createClient(url, publishable, { auth: { persistSession: false } });
  const { data: who, error: authError } = await users.auth.getUser(token);
  if (authError || !who || !who.user) return json(401, { error: "signin" }, headers);
  const userId = who.user.id;

  const apiKey = Deno.env.get("ANTHROPIC_API_KEY");
  if (!apiKey) return json(503, { error: "not_configured" }, headers);

  let body: { messages?: unknown; profile?: unknown; study?: boolean; studyId?: string };
  try { body = await req.json(); } catch { return json(400, { error: "body" }, headers); }
  const messages = cleanMessages(body.messages);
  if (!messages) return json(400, { error: "messages" }, headers);
  const profile = JSON.stringify(body.profile || {}).slice(0, 6000);

  const admin = createClient(url, secret, { auth: { persistSession: false } });
  // Access: a Pro subscription, or taking part in a study that is open right now (checked here, not trusted from the app).
  let inStudy = false;
  if (body.study && typeof body.studyId === "string" && body.studyId.length <= 64) {
    const { data: open } = await admin.rpc("study_is_open", { sid: body.studyId });
    inStudy = open === true;
  }
  if (!inStudy) {
    const { data: pro } = await admin.rpc("has_pro", { p_user: userId });
    if (pro !== true) return json(402, { error: "pro" }, headers);
  }
  const limit = Math.max(1, Number(Deno.env.get("TUTOR_DAILY_LIMIT") || 40));
  const { data: used, error: useError } = await admin.rpc("tutor_use", { p_user: userId, p_limit: limit });
  if (useError) return json(500, { error: "usage" }, headers);
  if (used === -1) return json(429, { error: "limit", limit }, headers);

  const client = new Anthropic({ apiKey });
  const model = Deno.env.get("TUTOR_MODEL") || "claude-opus-5-5";
  const system = `${SYSTEM}${inStudy ? STUDY_RULES : ""}\n\nLearner profile (from the app, as JSON):\n${profile}`;
  const enc = new TextEncoder();
  const send = (ctrl: ReadableStreamDefaultController, obj: unknown) => ctrl.enqueue(enc.encode(`data: ${JSON.stringify(obj)}\n\n`));

  const stream = new ReadableStream({
    async start(ctrl) {
      try {
        const run = client.messages.stream({
          model,
          max_tokens: 2000,
          system,
          messages,
          output_config: { effort: "low" },
        });
        for await (const ev of run) {
          if (ev.type === "content_block_delta" && ev.delta.type === "text_delta") send(ctrl, { t: ev.delta.text });
        }
        const final = await run.finalMessage();
        await admin.rpc("tutor_tokens", { p_user: userId, p_in: final.usage.input_tokens, p_out: final.usage.output_tokens });
        send(ctrl, { done: true, stop: final.stop_reason, model: final.model, remaining: Math.max(0, limit - Number(used)) });
      } catch (e) {
        send(ctrl, { error: "model", message: e instanceof Error ? e.message.slice(0, 200) : "error" });
      }
      ctrl.close();
    },
  });
  return new Response(stream, { headers: { ...headers, "Content-Type": "text/event-stream", "Cache-Control": "no-cache" } });
});
