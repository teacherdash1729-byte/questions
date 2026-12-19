export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";

/** Optional: only allow emails from this domain (e.g. "harrowschool.org.uk"). */
export const ALLOWED_EMAIL_DOMAIN = (process.env.NEXT_PUBLIC_ALLOWED_EMAIL_DOMAIN ?? "")
  .trim()
  .toLowerCase();

export function isEmailAllowed(email: string | null | undefined): boolean {
  if (!ALLOWED_EMAIL_DOMAIN) return true;
  if (!email) return false;
  return email.toLowerCase().endsWith(`@${ALLOWED_EMAIL_DOMAIN}`);
}
