/** Supabase settings come from VITE_ env vars at build time. Without them Patra stays on the device. */
export const SUPABASE_URL: string = (import.meta.env.VITE_SUPABASE_URL ?? '').trim();
export const SUPABASE_KEY: string = (import.meta.env.VITE_SUPABASE_ANON_KEY ?? '').trim();
export const syncConfigured = (): boolean => /^https:\/\//.test(SUPABASE_URL) && SUPABASE_KEY.length > 20;
export const AUTH_STORAGE_KEY = 'patra-auth';
/** Set on sign-in, cleared only by लगआउट: an expired session never locks her out of her papers. */
export const SIGNED_IN_KEY = 'patra-signed-in';
/** The account this phone's papers belong to. */
export const OWNER_KEY = 'patra-owner';
