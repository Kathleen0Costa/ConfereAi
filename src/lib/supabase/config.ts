export function supabaseConfig() {
  // Read in the server process so a build can be configured at startup.
  const env = process.env;
  const url = env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();
  return url && key ? { url, key } : null;
}

export function googleLoginEnabled() {
  return process.env.AUTH_GOOGLE_ENABLED === "true";
}
