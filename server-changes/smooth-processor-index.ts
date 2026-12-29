import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

/* EduVerse · smooth-processor (shown as "Paper")
   Serves paid PDFs. The website calls:  GET /functions/v1/smooth-processor?path=<folder>/<file>.pdf
   (the path as written in data/site-data.js without the leading "paid/").
   Every call checks, on the server and from the database only:
     1. signed in, 2. not banned, 3. owner / developer, OR an active Pro plan, OR a path the owner opened for this account.
   Revision books (the StudyNotes_ folders) and teachers' courses (classroom) are sold separately: a plan does NOT open
   them, only the owner / developer or a path opened for the account (paper_access).
   Files come from the PRIVATE Storage bucket "paid-papers" (service role), then, if you set the two optional
   secrets below, from a private GitHub repo. Nothing is ever read with the student's own token.
   Secrets used: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY (both are there by default),
   optional PAPERS_TOKEN (or GITHUB_TOKEN: a read-only token) and PAPERS_REPO (like "owner/repo"),
   optional PAPERS_BRANCH (default "main"), optional PAPERS_REPO_PREFIX (folder inside the repo; when it is
   not set, "paid/<path>" is tried first and then "<path>"). */

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
};
const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { ...cors, "Content-Type": "application/json" } });

const BUCKET = "paid-papers";
const GITHUB_WAIT_MS = 20000;   // how long to wait for GitHub to start answering

/* Sold on their own, so a plan does not open them. */
const SOLD_SEPARATELY = /^(studynotes_[^/]*|classroom)\//i;

/* A plain relative PDF path and nothing else. "%" is refused: the storage library puts the path into a web
   address as it is, where "%2e%2e" means "..", so a student given one folder could climb into another. */
function cleanPath(raw: string): string {
  const rel = raw.replace(/^paid\//, "");
  if (!rel || rel.length > 300 || !/^[A-Za-z0-9._\-\/ ()&,+']+\.pdf$/i.test(rel)) return "";
  if (rel.split("/").some((part) => part === "" || part === "." || part === "..")) return "";
  /* a second "paid/" would hide the real folder from the check above and still be found in the repository */
  if (/^paid\//i.test(rel)) return "";
  return rel;
}

/* A table that has not been created yet is not a fault; any other error is. */
const missingTable = (e: any) => e?.code === "42P01" || e?.code === "PGRST205";

async function githubFile(token: string, repo: string, branch: string, gitPath: string): Promise<Response> {
  const stop = new AbortController(), timer = setTimeout(() => stop.abort(), GITHUB_WAIT_MS);
  try {
    return await fetch(
      `https://api.github.com/repos/${repo}/contents/${gitPath.split("/").map(encodeURIComponent).join("/")}?ref=${encodeURIComponent(branch)}`,
      { headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github.raw", "User-Agent": "eduverse-papers" }, signal: stop.signal },
    );
  } finally {
    clearTimeout(timer);   // only the wait for the first answer is limited, not the download itself
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "GET") return json({ error: "METHOD_NOT_ALLOWED" }, 405);

  try {
    const url = Deno.env.get("SUPABASE_URL");
    const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !service) return json({ error: "SERVER_NOT_READY" }, 500);
    const admin = createClient(url, service);

    /* 1. signed in: the token is verified by Supabase, never decoded by hand */
    const auth = req.headers.get("Authorization") ?? "";
    if (!auth.startsWith("Bearer ")) return json({ error: "AUTH_REQUIRED" }, 401);
    const { data: { user }, error: authError } = await admin.auth.getUser(auth.slice(7));
    if (authError || !user) return json({ error: "AUTH_REQUIRED" }, 401);

    /* the path (searchParams has already decoded it once; it is not decoded again) */
    const rel = cleanPath(new URL(req.url).searchParams.get("path") ?? "");
    if (!rel) return json({ error: "BAD_PATH" }, 400);

    /* 2. not banned (if the check itself fails, nothing is served) */
    const { data: ban, error: banError } = await admin.from("account_bans").select("user_id").eq("user_id", user.id).maybeSingle();
    if (banError && !missingTable(banError)) return json({ error: "SERVER_ERROR" }, 503);
    if (ban) return json({ error: "ACCOUNT_SUSPENDED" }, 403);

    /* 3. owner / developer, or an active plan, or a path the owner opened */
    let allowed = false;
    const { data: profile } = await admin.from("profiles").select("role").eq("id", user.id).maybeSingle();
    if (["owner", "co-owner", "deputy"].includes(String(profile?.role ?? ""))) allowed = true;

    if (!allowed && !SOLD_SEPARATELY.test(rel)) {
      const { data: lim } = await admin.from("user_limits").select("plan,pro_until").eq("user_id", user.id).maybeSingle();
      if (lim?.plan === "pro" && (!lim.pro_until || new Date(lim.pro_until).getTime() > Date.now())) allowed = true;
    }
    if (!allowed) {
      const { data: rows } = await admin.from("paper_access").select("path").eq("user_id", user.id);
      allowed = (rows ?? []).some((r: any) => {
        const a = String(r?.path ?? "");
        return a === rel || (a.endsWith("/") && rel.startsWith(a));
      });
    }
    if (!allowed) return json({ error: "PLAN_REQUIRED" }, 403);

    /* the file, from the private store */
    const headers = {
      ...cors,
      "Content-Type": "application/pdf",
      "Cache-Control": "private, no-store",
      "Content-Disposition": "inline",
      "X-Content-Type-Options": "nosniff",
    };
    const fromBucket = await admin.storage.from(BUCKET).download(rel);
    if (!fromBucket.error && fromBucket.data) return new Response(fromBucket.data.stream(), { status: 200, headers });

    const token = Deno.env.get("PAPERS_TOKEN") || Deno.env.get("GITHUB_TOKEN"), repo = Deno.env.get("PAPERS_REPO");
    if (token && repo) {
      const branch = Deno.env.get("PAPERS_BRANCH") || "main";
      const set = Deno.env.get("PAPERS_REPO_PREFIX");
      for (const prefix of set == null ? ["paid", ""] : [set.replace(/^\/+|\/+$/g, "")]) {
        const gh = await githubFile(token, repo, branch, (prefix ? prefix + "/" : "") + rel);
        if (gh.ok && gh.body) return new Response(gh.body, { status: 200, headers });
        if (gh.status !== 404) {
          console.error("smooth-processor: GitHub answered", gh.status);
          return json({ error: "UPSTREAM" }, 502);
        }
      }
    }
    return json({ error: "NOT_FOUND" }, 404);
  } catch (e) {
    console.error("smooth-processor", e);
    return json({ error: "SERVER_ERROR" }, 500);
  }
});
