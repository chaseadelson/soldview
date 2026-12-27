/**
 * POST /api/photo-check — AI look at a job's proof photo.
 *
 * Body: { jobId, path } where path is the object path inside the
 * private `job-photos` bucket. The caller must be signed in AND a
 * party to the job (checked through their own RLS-bound session).
 *
 * If OPENAI_API_KEY is not configured the route answers
 * { configured: false } and nothing else happens — the job page then
 * shows the neutral "AI check: not switched on yet" badge. When a key
 * exists, a vision model answers one narrow question about the photo
 * (service-aware), and the verdict is stored on jobs.photo_ai_* plus a
 * job_events timeline note. The verdict is ADVISORY ONLY: it never
 * blocks, delays or reverses completion.
 */

import { NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  createServerClient,
  createServiceRoleClient,
} from "@/lib/supabase/server";

const MODEL = "gpt-4o-mini";

type Verdict =
  | "post_up"
  | "no_post"
  | "post_gone"
  | "post_present"
  | "unsure";

const PROMPTS: Record<string, { question: string; allowed: Verdict[] }> = {
  installation: {
    question:
      "Does this photo show a real-estate sign post standing upright and installed in the ground (a yard sign post, with or without a panel hanging on it)?",
    allowed: ["post_up", "no_post", "unsure"],
  },
  removal: {
    question:
      "This photo was taken where a real-estate sign post used to stand. Is the sign post gone from the scene?",
    allowed: ["post_gone", "post_present", "unsure"],
  },
};

const GENERIC_PROMPT = {
  question:
    "Does this photo show a real-estate sign post standing upright and installed in the ground?",
  allowed: ["post_up", "no_post", "unsure"] as Verdict[],
};

export async function POST(request: Request) {
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) {
    return NextResponse.json({ configured: false });
  }

  const session = await createServerClient();
  if (!session) {
    return NextResponse.json({ error: "not configured" }, { status: 503 });
  }
  const {
    data: { user },
  } = await session.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "not signed in" }, { status: 401 });
  }

  let body: { jobId?: unknown; path?: unknown };
  try {
    body = (await request.json()) as { jobId?: unknown; path?: unknown };
  } catch {
    return NextResponse.json({ error: "bad request" }, { status: 400 });
  }
  const jobId = typeof body.jobId === "string" ? body.jobId : null;
  const path = typeof body.path === "string" ? body.path : null;
  if (!jobId || !path || !path.startsWith(`jobs/${jobId}/`)) {
    return NextResponse.json({ error: "bad request" }, { status: 400 });
  }

  // Party check via the caller's own session: RLS only returns the job
  // to its agent, its installer, or an admin.
  const { data: job } = await session
    .from("jobs")
    .select("id, service, status")
    .eq("id", jobId)
    .maybeSingle();
  if (!job) {
    return NextResponse.json({ error: "job not found" }, { status: 404 });
  }
  const service = (job as { service: string }).service;
  const jobStatus = (job as { status: string }).status;

  // Writes prefer the service role (bypasses the jobs guard trigger);
  // the caller's session is the fallback — the guard trigger permits
  // parties to write the photo_ai_* columns.
  const writer: SupabaseClient = createServiceRoleClient() ?? session;

  let { data: signed, error: signError } = await writer.storage
    .from("job-photos")
    .createSignedUrl(path, 600);
  if ((signError || !signed?.signedUrl) && writer !== session) {
    // A misconfigured service-role key must not block a check the
    // signed-in party could run under their own storage policies.
    console.error("photo-check: service-role sign failed, retrying as user", {
      message: signError?.message,
    });
    ({ data: signed, error: signError } = await session.storage
      .from("job-photos")
      .createSignedUrl(path, 600));
  }
  if (signError || !signed?.signedUrl) {
    console.error("photo-check: could not sign photo URL", {
      message: signError?.message,
    });
    return NextResponse.json(
      { configured: true, stage: "photo_read", error: "could not read the photo" },
      { status: 502 },
    );
  }

  const prompt = PROMPTS[service] ?? GENERIC_PROMPT;
  let verdict: Verdict = "unsure";
  let note = "";
  try {
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: MODEL,
        response_format: { type: "json_object" },
        messages: [
          {
            role: "user",
            content: [
              {
                type: "text",
                text: `${prompt.question} Answer with JSON only: {"verdict": one of ${prompt.allowed
                  .map((v) => `"${v}"`)
                  .join(", ")}, "note": a short plain-English observation}. Use "unsure" when the photo is blurry, dark, or the scene is ambiguous.`,
              },
              { type: "image_url", image_url: { url: signed.signedUrl } },
            ],
          },
        ],
        max_tokens: 200,
      }),
    });
    if (!res.ok) throw new Error(`OpenAI ${res.status}`);
    const json = (await res.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    const parsed = JSON.parse(
      json.choices?.[0]?.message?.content ?? "{}",
    ) as { verdict?: string; note?: string };
    if (parsed.verdict && prompt.allowed.includes(parsed.verdict as Verdict)) {
      verdict = parsed.verdict as Verdict;
    }
    note = typeof parsed.note === "string" ? parsed.note.slice(0, 300) : "";
  } catch (err) {
    console.error("photo-check: OpenAI call failed", {
      message: err instanceof Error ? err.message : "unknown error",
    });
    return NextResponse.json(
      { configured: true, stage: "openai", error: "AI check failed to run" },
      { status: 502 },
    );
  }

  const timelineNote = `AI photo check: ${verdict}${note ? ` — ${note}` : ""}`;
  await writer
    .from("jobs")
    .update({
      photo_ai_verdict: verdict,
      photo_ai_note: note || null,
      photo_ai_at: new Date().toISOString(),
    })
    .eq("id", jobId);
  await writer.from("job_events").insert({
    job_id: jobId,
    // job_events.status is the lifecycle enum; the note carries the
    // meaning, stamped against the job's status at check time.
    status: jobStatus,
    note: timelineNote,
    actor_id: user.id,
  });

  return NextResponse.json({ configured: true, verdict, note });
}
