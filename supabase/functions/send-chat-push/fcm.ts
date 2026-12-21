import { type SupabaseClient } from "jsr:@supabase/supabase-js@2"

type AdminClient = SupabaseClient<any, any, any, any, any>

type NativeCall = { id: string; call_type: "voice" | "video" }
type TokenRow = { id: string; token: string; user_id: string }

let cachedAccessToken: { value: string; expiresAt: number } | null = null

function base64Url(value: string | Uint8Array) {
  const bytes = typeof value === "string" ? new TextEncoder().encode(value) : value
  let binary = ""
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/g, "")
}

function pemBytes(pem: string) {
  const encoded = pem.replace(/-----BEGIN PRIVATE KEY-----|-----END PRIVATE KEY-----|\s/g, "")
  const binary = atob(encoded)
  return Uint8Array.from(binary, (character) => character.charCodeAt(0))
}

async function getFcmAccessToken(serviceAccount: {
  client_email: string
  private_key: string
}) {
  if (cachedAccessToken && cachedAccessToken.expiresAt > Date.now() + 60_000) {
    return cachedAccessToken.value
  }
  const now = Math.floor(Date.now() / 1000)
  const unsigned = [
    base64Url(JSON.stringify({ alg: "RS256", typ: "JWT" })),
    base64Url(JSON.stringify({
      iss: serviceAccount.client_email,
      scope: "https://www.googleapis.com/auth/firebase.messaging",
      aud: "https://oauth2.googleapis.com/token",
      iat: now,
      exp: now + 3600,
    })),
  ].join(".")
  const key = await crypto.subtle.importKey(
    "pkcs8",
    pemBytes(serviceAccount.private_key.replaceAll("\\n", "\n")),
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["sign"],
  )
  const signature = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, new TextEncoder().encode(unsigned))
  const assertion = unsigned + "." + base64Url(new Uint8Array(signature))
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion,
    }),
  })
  if (!response.ok) throw new Error("FCM OAuth token exchange failed")
  const payload = await response.json()
  if (typeof payload.access_token !== "string") throw new Error("FCM OAuth response did not contain an access token")
  cachedAccessToken = {
    value: payload.access_token,
    expiresAt: Date.now() + Math.max(60, Number(payload.expires_in) || 3600) * 1000,
  }
  return payload.access_token as string
}

export async function sendNativeCallPushes(
  admin: AdminClient,
  recipientIds: string[],
  call: NativeCall,
  callerName: string,
) {
  const rawAccount = Deno.env.get("FIREBASE_SERVICE_ACCOUNT_JSON")
  if (!rawAccount) return { configured: false, sent: 0, failed: 0, invalid: 0 }

  let serviceAccount: { project_id: string; client_email: string; private_key: string }
  try {
    serviceAccount = JSON.parse(rawAccount)
  } catch {
    throw new Error("FIREBASE_SERVICE_ACCOUNT_JSON is not valid JSON")
  }
  if (serviceAccount.project_id !== "connect-bcb92" ||
      !serviceAccount.client_email || !serviceAccount.private_key) {
    throw new Error("FIREBASE_SERVICE_ACCOUNT_JSON must contain a valid service account for connect-bcb92")
  }

  const { data, error } = await admin.from("native_push_tokens")
    .select("id,user_id,token").eq("platform", "android").in("user_id", recipientIds)
  if (error) throw error
  const tokens = (data ?? []) as TokenRow[]
  if (!tokens.length) return { configured: true, sent: 0, failed: 0, invalid: 0 }

  const accessToken = await getFcmAccessToken(serviceAccount)
  let sent = 0
  let failed = 0
  let invalid = 0
  await Promise.all(tokens.map(async (row) => {
    const response = await fetch(
      `https://fcm.googleapis.com/v1/projects/${encodeURIComponent(serviceAccount.project_id)}/messages:send`,
      {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          message: {
            token: row.token,
            data: {
              type: "incoming_call",
              call_id: call.id,
              caller_name: callerName,
              call_type: call.call_type,
            },
            android: {
              priority: "high",
              ttl: "60s",
              collapse_key: "connect-incoming-call",
            },
          },
        }),
      },
    )
    if (response.ok) {
      sent += 1
      return
    }
    failed += 1
    let errorCode = ""
    try {
      const payload = await response.json()
      errorCode = payload?.error?.details?.find?.((detail: { errorCode?: string }) => detail?.errorCode)?.errorCode
        ?? payload?.error?.status
        ?? ""
    } catch {
      // The response body is not needed for retry accounting.
    }
    if (errorCode === "UNREGISTERED") {
      const { error: deleteError } = await admin.from("native_push_tokens").delete().eq("id", row.id)
      if (!deleteError) invalid += 1
      else console.error("Could not remove an invalid native push token.", { code: deleteError.code })
    } else {
      console.error("Native FCM delivery failed.", { status: response.status, code: errorCode || "FCM_ERROR" })
    }
  }))
  return { configured: true, sent, failed, invalid }
}
