// INFRA MEDIK POS — Request Password Reset Edge Function
//
// Admin-only. Issues a single-use, 6-hour password reset link for another
// user and emails it to them. The raw token is never returned to the
// caller — only the recipient's inbox ever holds it.
//
// Required secrets (Supabase dashboard → Settings → Edge Functions):
//   SUPABASE_URL               Injected automatically by Supabase
//   SUPABASE_SERVICE_ROLE_KEY  Injected automatically by Supabase
//   SMTP_HOST                  Your SMTP server hostname
//   SMTP_PORT                  Your SMTP server port (e.g. 465 or 587)
//   SMTP_USER                  SMTP authentication username
//   SMTP_PASS                  SMTP authentication password
//   EMAIL_FROM                 Sender address, e.g. "Infra Medik POS <noreply@yourdomain.com>"
//   APP_NAME                   Optional display name in emails (default: "Infra Medik POS")
//
// The link's host is taken from the request Origin, validated against
// ALLOWED_ORIGINS — so a reset issued from localhost links to localhost
// and one issued from the portal links to the portal.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import nodemailer from "npm:nodemailer@6";

// ── Environment ────────────────────────────────────────────
const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY  = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const SMTP_HOST    = Deno.env.get("SMTP_HOST");
const SMTP_PORT    = parseInt(Deno.env.get("SMTP_PORT") ?? "465", 10);
const SMTP_USER    = Deno.env.get("SMTP_USER");
const SMTP_PASS    = Deno.env.get("SMTP_PASS");
const EMAIL_FROM   = Deno.env.get("EMAIL_FROM") ?? "noreply@inframedik.com";
const APP_NAME     = Deno.env.get("APP_NAME")  ?? "Infra Medik POS";

// ── Allowed CORS origins ───────────────────────────────────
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

// ── Helpers ────────────────────────────────────────────────

/** 32 random bytes, hex-encoded — 256 bits of entropy in the link. */
function generateResetToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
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

/**
 * Replacement password applied to the auth user once the email is on its
 * way. Nobody holds this value, which is what takes the old password out
 * of service — the account can only be entered through the reset link.
 */
function generateUnknowablePassword(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(24));
  return "Rst1!" + Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/** Expiry rendered in the shop's own timezone, not the server's. */
function formatKampala(iso: string): string {
  return new Date(iso).toLocaleString("en-GB", {
    timeZone: "Africa/Kampala",
    weekday:  "short",
    day:      "2-digit",
    month:    "short",
    hour:     "2-digit",
    minute:   "2-digit",
    hour12:   true,
  }) + " (EAT)";
}

/**
 * Send the reset link. Unlike the welcome email in create-user, a failure
 * here is fatal: the link exists nowhere else, so a silent failure would
 * leave the account unreachable.
 */
async function sendResetEmail(
  email: string,
  fullName: string,
  resetUrl: string,
  expiresAt: string,
): Promise<void> {
  const secure = SMTP_PORT === 465;

  const transporter = nodemailer.createTransport({
    host: SMTP_HOST,
    port: SMTP_PORT,
    secure,
    auth: { user: SMTP_USER, pass: SMTP_PASS },
  });

  await transporter.sendMail({
    from: EMAIL_FROM,
    to: email,
    subject: `Reset your ${APP_NAME} password`,
    html: `
      <div style="font-family:Arial,sans-serif;max-width:520px;margin:0 auto">
        <h2 style="color:#1a1a2e">${APP_NAME}</h2>
        <p>Hello <strong>${fullName}</strong>,</p>
        <p>An administrator has started a password reset for your account.
           Click the button below to choose a new password.</p>
        <p style="text-align:center;margin:28px 0">
          <a href="${resetUrl}"
             style="background:#0D47A1;color:#ffffff;text-decoration:none;
                    padding:14px 28px;border-radius:8px;font-weight:600;
                    display:inline-block">
            Set a new password
          </a>
        </p>
        <p style="color:#555;font-size:0.85em">
          If the button does not work, copy this link into your browser:<br>
          <span style="word-break:break-all">${resetUrl}</span>
        </p>
        <table style="border:1px solid #e0e0e0;border-radius:8px;
                      padding:16px 24px;background:#f9f9f9;width:100%">
          <tr>
            <td style="padding:6px 0;color:#555">Link expires</td>
            <td style="padding:6px 0;font-weight:600">${formatKampala(expiresAt)}</td>
          </tr>
        </table>
        <p style="color:#d32f2f;font-size:0.9em;margin-top:16px">
          &#9888; Your previous password no longer works &mdash; this link is
          now the only way back into your account. It expires 6 hours after
          it was issued and can only be used once.<br>
          If you did not expect this email, contact your administrator
          immediately.
        </p>
      </div>
    `,
  });
}

// ── Main handler ───────────────────────────────────────────
Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin");
  const headers = corsHeaders(origin);

  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers });
  }

  try {
    // ── 1. The link's host comes from the caller's origin ──
    if (!origin || !ALLOWED_ORIGINS.has(origin)) {
      return new Response(
        JSON.stringify({ error: "Origin not allowed" }),
        { status: 403, headers },
      );
    }

    // Fail before issuing anything if email cannot leave the building.
    if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS) {
      console.error("[request-password-reset] SMTP secrets not configured.");
      return new Response(
        JSON.stringify({
          error: "Email delivery is not configured. Contact your system administrator.",
        }),
        { status: 500, headers },
      );
    }

    // ── 2. Verify caller token ───────────────────────────
    const authHeader = req.headers.get("authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers,
      });
    }

    const adminClient = createClient(SUPABASE_URL, SERVICE_KEY, {
      auth: { persistSession: false },
    });

    // Caller-scoped client — forwards user JWT so auth.uid() resolves in RPCs
    const callerClient = createClient(SUPABASE_URL, SERVICE_KEY, {
      global: { headers: { Authorization: authHeader } },
      auth: { persistSession: false },
    });

    const {
      data: { user: caller },
      error: callerErr,
    } = await callerClient.auth.getUser();

    if (callerErr || !caller) {
      return new Response(JSON.stringify({ error: "Invalid token" }), {
        status: 401,
        headers,
      });
    }

    const { data: callerProfile, error: profileErr } = await adminClient
      .from("profiles")
      .select("role")
      .eq("id", caller.id)
      .is("deleted_at", null)
      .single();

    if (
      profileErr ||
      (callerProfile as { role: string } | null)?.role !== "admin"
    ) {
      return new Response(
        JSON.stringify({ error: "Forbidden: admin access required" }),
        { status: 403, headers },
      );
    }

    // ── 3. Parse & validate payload ──────────────────────
    const body = await req.json();
    const { user_id, email } = body as { user_id: string; email: string };

    if (!user_id || !email) {
      return new Response(
        JSON.stringify({ error: "user_id and email are required" }),
        { status: 400, headers },
      );
    }

    // ── 4. Issue the token (6h TTL enforced in the DB) ───
    const rawToken  = generateResetToken();
    const tokenHash = await sha256Hex(rawToken);

    const { data: expiresAt, error: issueErr } = await callerClient.rpc(
      "admin_issue_password_reset",
      {
        p_user_id:    user_id,
        p_email:      email,
        p_token_hash: tokenHash,
      },
    );

    if (issueErr) {
      console.error("[request-password-reset] RPC error:", issueErr.message);
      return new Response(JSON.stringify({ error: issueErr.message }), {
        status: 422,
        headers,
      });
    }

    // ── 5. Email the link ────────────────────────────────
    const resetUrl = `${origin}/reset-password?token=${rawToken}`;

    const { data: target } = await adminClient
      .from("profiles")
      .select("full_name")
      .eq("id", user_id)
      .single();

    try {
      await sendResetEmail(
        email,
        (target as { full_name: string } | null)?.full_name ?? email,
        resetUrl,
        expiresAt as string,
      );
    } catch (mailErr) {
      // Roll the token back so no live link is left dangling, and leave the
      // account's current password intact — the user can still sign in.
      await callerClient.rpc("admin_revoke_password_reset", {
        p_token_hash: tokenHash,
      });
      console.error("[request-password-reset] Email failed:", mailErr);
      return new Response(
        JSON.stringify({
          error:
            "Could not send the reset email. No change was made to this account.",
        }),
        { status: 502, headers },
      );
    }

    // ── 6. Retire the current password ───────────────────
    // Only after the email is away: the link is now the sole way in.
    const { error: scrambleErr } = await adminClient.auth.admin.updateUserById(
      user_id,
      { password: generateUnknowablePassword() },
    );

    if (scrambleErr) {
      // The link still works, so the reset is usable — but the old password
      // also still works. Surface it rather than reporting a clean success.
      console.error(
        "[request-password-reset] Could not retire old password:",
        scrambleErr.message,
      );
      return new Response(
        JSON.stringify({
          success:    true,
          expires_at: expiresAt,
          warning:
            "Reset email sent, but the previous password could not be disabled.",
        }),
        { headers },
      );
    }

    console.info("[request-password-reset] Reset link sent to", email);

    return new Response(
      JSON.stringify({ success: true, expires_at: expiresAt }),
      { headers },
    );
  } catch (err) {
    console.error("[request-password-reset] Unhandled error:", err);
    return new Response(
      JSON.stringify({
        success: false,
        error: err instanceof Error ? err.message : String(err),
      }),
      { status: 500, headers },
    );
  }
});
