import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const buckets = [
  "banjara-chat-media",
  "banjara-group-media",
  "banjara-media",
  "banjara-profile-avatars",
  "banjara-stories",
];

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

async function collectUserFiles(
  admin: ReturnType<typeof createClient>,
  bucket: string,
  prefix: string,
  output: string[],
) {
  let offset = 0;
  while (true) {
    const { data, error } = await admin.storage.from(bucket).list(prefix, {
      limit: 1000,
      offset,
      sortBy: { column: "name", order: "asc" },
    });
    if (error) throw error;
    const entries = data ?? [];
    for (const entry of entries) {
      if (!entry.name || entry.name === ".emptyFolderPlaceholder") continue;
      const path = `${prefix}/${entry.name}`;
      if (entry.id) output.push(path);
      else await collectUserFiles(admin, bucket, path, output);
    }
    if (entries.length < 1000) break;
    offset += entries.length;
  }
}

async function removeUserFiles(admin: ReturnType<typeof createClient>, userId: string) {
  let removed = 0;
  for (const bucket of buckets) {
    const paths: string[] = [];
    await collectUserFiles(admin, bucket, userId, paths);
    for (let index = 0; index < paths.length; index += 100) {
      const batch = paths.slice(index, index + 100);
      const { error } = await admin.storage.from(bucket).remove(batch);
      if (error) throw new Error(`Could not remove account media from ${bucket}: ${error.message}`);
      removed += batch.length;
    }
  }
  return removed;
}

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return json({ error: "Method not allowed." }, 405);

  const authorization = request.headers.get("Authorization");
  if (!authorization?.startsWith("Bearer ")) return json({ error: "Authentication is required." }, 401);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const publishableKeys = JSON.parse(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS") ?? "{}");
  const secretKeys = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}");
  const anonKey = publishableKeys.default ?? Deno.env.get("SUPABASE_ANON_KEY");
  const serviceRoleKey = secretKeys.default ?? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    console.error("Account deletion is missing required Supabase environment configuration.");
    return json({ error: "Account deletion is temporarily unavailable." }, 503);
  }

  const authClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data: { user }, error: authError } = await authClient.auth.getUser();
  if (authError || !user) return json({ error: "Authentication is required." }, 401);

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  try {
    const { data: profile, error: profileError } = await admin.from("profiles")
      .select("is_admin").eq("id", user.id).maybeSingle();
    if (profileError) throw profileError;
    if (profile?.is_admin) {
      const { count, error: adminCountError } = await admin.from("profiles")
        .select("id", { count: "exact", head: true }).eq("is_admin", true);
      if (adminCountError) throw adminCountError;
      if ((count ?? 0) <= 1) {
        return json({ error: "Transfer administrator access to another account before deleting this account." }, 409);
      }
    }
    const removedFiles = await removeUserFiles(admin, user.id);
    const { error: deleteError } = await admin.auth.admin.deleteUser(user.id);
    if (deleteError) {
      console.error("Account deletion failed after media cleanup.", { code: deleteError.code });
      return json({ error: "Could not finish deleting the account. Please retry or contact support." }, 500);
    }
    return json({ success: true, removed_files: removedFiles });
  } catch (error) {
    console.error("Account deletion failed.", error instanceof Error ? error.message : String(error));
    return json({ error: "Could not delete account data. No account was deleted; please retry." }, 500);
  }
});
