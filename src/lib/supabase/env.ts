export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";

/**
 * Only Google accounts with these email domains may sign in.
 * Defaults to Harrow Hong Kong. Set NEXT_PUBLIC_ALLOWED_EMAIL_DOMAINS to a
 * comma-separated list to change it. Keep it in step with
 * public.allowed_email_domains() in supabase/schema.sql.
 */
export const ALLOWED_EMAIL_DOMAINS = (
  process.env.NEXT_PUBLIC_ALLOWED_EMAIL_DOMAINS || "harrowhongkong.hk"
)
  .split(",")
  .map((d) => d.trim().toLowerCase().replace(/^@/, ""))
  .filter(Boolean);

/**
 * Extra individual accounts allowed in (e.g. a teacher's personal Gmail).
 * Server-only on purpose (no NEXT_PUBLIC_), so the addresses never appear in
 * the public code or in the browser. Set ALLOWED_EMAILS in Vercel as a
 * comma-separated list, and add the same addresses to public.allowed_emails
 * in Supabase.
 */
function allowedEmails(): string[] {
  return (process.env.ALLOWED_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

/** Server-side check: call from the proxy or route handlers, not the browser. */
export function isEmailAllowed(email: string | null | undefined): boolean {
  if (!email) return false;
  const lower = email.toLowerCase();
  return (
    ALLOWED_EMAIL_DOMAINS.some((d) => lower.endsWith(`@${d}`)) || allowedEmails().includes(lower)
  );
}
