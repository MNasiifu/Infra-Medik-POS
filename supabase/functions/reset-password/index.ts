// INFRA MEDIK POS — Reset Password Edge Function
//
// Consumes a token issued by request-password-reset and writes the user's
// chosen password. Called from the public /reset-password page, so there
// is no signed-in user: the token itself is the credential.
//
// The anon key that supabase-js sends as the Authorization header is a
// valid JWT, so this deploys with Supabase's default JWT verification —
// no --no-verify-jwt needed.
//
// Required secrets:
//   SUPABASE_URL               Injected automatically by Supabase
//   SUPABASE_SERVICE_ROLE_KEY  Injected automatically by Supabase

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY  = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

const ALLOWED_ORIGINS = new Set([
  "http://localhost:5173",
  "https://portal.inframedikafrika.com",
  "https://inframedikafrika.com",
]);

function corsHeaders(requestOrigin: string | null): Record<string, string> {
  const base: Record<string, string> = {
    "Access-Control-Allow-Headers":
      "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Content-Type": "application/json",
  };

  if (requestOrigin && ALLOWED_ORIGINS.has(requestOrigin)) {
    base["Access-Control-Allow-Origin"] = requestOrigin;
    base["Vary"] = "Origin";
  }

  return base;
}

async function sha256Hex(input: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(input),
  );
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/** Mirrors the client-side Zod rules — the client is not the gate. */
function validatePassword(password: unknown): string | null {
  if (typeof password !== "string" || password.length < 8) {
    return "Password must be at least 8 characters";
  }
  if (password.length > 72) {
    return "Password must be 72 characters or fewer";
  }
  if (!/[A-Z]/.test(password)) {
    return "Password must include at least one uppercase letter";
  }
  if (!/[0-9]/.test(password)) {
    return "Password must include at least one number";
  }
  return null;
}

// Token-state failures map to a stable code the page turns into copy.
const TOKEN_ERRORS: Record<string, { code: string; message: string }> = {
  INVALID_TOKEN: {
    code: "invalid",
    message: "This reset link is not valid. Ask your administrator for a new one.",
  },
  EXPIRED_TOKEN: {
    code: "expired",
    message: "This reset link has expired. Ask your administrator for a new one.",
  },
  USED_TOKEN: {
    code: "used",
    message: "This reset link has already been used. Ask your administrator for a new one.",
  },
};

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin");
  const headers = corsHeaders(origin);

  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers });
  }

  try {
    const body = await req.json();
    const { token, new_password } = body as {
      token: string;
      new_password: string;
    };

    if (!token || typeof token !== "string") {
      return new Response(
        JSON.stringify({ error: TOKEN_ERRORS.INVALID_TOKEN.message, code: "invalid" }),
        { status: 400, headers },
      );
    }

    const passwordError = validatePassword(new_password);
    if (passwordError) {
      return new Response(
        JSON.stringify({ error: passwordError, code: "weak_password" }),
        { status: 400, headers },
      );
    }

    const adminClient = createClient(SUPABASE_URL, SERVICE_KEY, {
      auth: { persistSession: false },
    });

    const tokenHash = await sha256Hex(token);

    // ── 1. Burn the token, atomically ────────────────────
    const { data: userId, error: consumeErr } = await adminClient.rpc(
      "consume_password_reset_token",
      { p_token_hash: tokenHash },
    );

    if (consumeErr || !userId) {
      const matched = Object.keys(TOKEN_ERRORS).find((key) =>
        consumeErr?.message?.includes(key),
      );
      const mapped = matched
        ? TOKEN_ERRORS[matched]
        : TOKEN_ERRORS.INVALID_TOKEN;

      if (!matched) {
        console.error("[reset-password] Consume failed:", consumeErr?.message);
      }

      return new Response(
        JSON.stringify({ error: mapped.message, code: mapped.code }),
        { status: 400, headers },
      );
    }

    // ── 2. Write the new password ────────────────────────
    const { error: updateErr } = await adminClient.auth.admin.updateUserById(
      userId as string,
      { password: new_password },
    );

    if (updateErr) {
      // Un-burn the token so the user can retry instead of being stranded.
      await adminClient.rpc("restore_password_reset_token", {
        p_token_hash: tokenHash,
      });
      console.error("[reset-password] Password update failed:", updateErr.message);
      return new Response(
        JSON.stringify({
          error: "Could not set your new password. Please try the link again.",
          code: "update_failed",
        }),
        { status: 422, headers },
      );
    }

    // ── 3. Clear the forced-change flag, revoke sessions ─
    // Non-fatal: the password is already changed, so never report failure
    // to the user from here.
    const { error: finalizeErr } = await adminClient.rpc(
      "finalize_password_reset",
      { p_user_id: userId },
    );

    if (finalizeErr) {
      console.error("[reset-password] Finalize failed:", finalizeErr.message);
    }

    console.info("[reset-password] Password reset completed for", userId);

    return new Response(JSON.stringify({ success: true }), { headers });
  } catch (err) {
    console.error("[reset-password] Unhandled error:", err);
    return new Response(
      JSON.stringify({
        success: false,
        error: err instanceof Error ? err.message : String(err),
      }),
      { status: 500, headers },
    );
  }
});
