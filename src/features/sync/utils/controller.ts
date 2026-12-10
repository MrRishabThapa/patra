/**
 * Session, triggers and status. supabase-js is loaded only when it's needed.
 * Syncs on open, when the phone comes back online or to the app, and a few seconds after edits;
 * retries while anything is unsent. Nothing runs while the app is closed.
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import { db } from '../../../core/db/db';
import { onWrite } from '../../../core/db/repo';
import { AUTH_STORAGE_KEY, OWNER_KEY, SIGNED_IN_KEY, SUPABASE_KEY, SUPABASE_URL, syncConfigured } from './config';
import { pendingCount, resetCursors, syncAll } from './engine';
import { classify, MESSAGES, signInMessage, SyncError } from './errors';
import { supabaseRemote } from './remote';

export interface SyncState {
  configured: boolean;
  /** she may use the app (always true when sync isn't set up) */
  allowed: boolean;
  email: string | null;
  syncing: boolean;
  lastSyncedAt: string | null;
  error: SyncError | null;
}

const read = (k: string) => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};
const write = (k: string, v: string | null) => {
  try {
    if (v === null) localStorage.removeItem(k);
    else localStorage.setItem(k, v);
  } catch {
    /* private mode */
  }
};

let state: SyncState = {
  configured: syncConfigured(),
  allowed: !syncConfigured() || !!read(SIGNED_IN_KEY),
  email: read(SIGNED_IN_KEY),
  syncing: false,
  lastSyncedAt: null,
  error: null,
};
const subs = new Set<() => void>();
const set = (p: Partial<SyncState>) => {
  state = { ...state, ...p };
  subs.forEach((f) => f());
};
export const getSyncState = () => state;
export const subscribeSync = (f: () => void) => {
  subs.add(f);
  return () => void subs.delete(f);
};

let clientP: Promise<SupabaseClient> | null = null;
const client = () =>
  (clientP ??= import('@supabase/supabase-js').then(({ createClient }) =>
    createClient(SUPABASE_URL, SUPABASE_KEY, {
      auth: { storageKey: AUTH_STORAGE_KEY, persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
    }),
  ));

async function syncOnce(): Promise<void> {
  if (!state.configured || !read(SIGNED_IN_KEY)) return;
  if (!navigator.onLine) return set({ error: new SyncError('offline', MESSAGES.offline) });
  set({ syncing: true, error: null });
  try {
    const sb = await client();
    const { data, error } = await sb.auth.getSession();
    if (!data.session) throw error ? classify(error) : new SyncError('auth', MESSAGES.auth);
    const r = await syncAll(supabaseRemote(sb));
    set({ error: r.error, lastSyncedAt: r.error ? state.lastSyncedAt : new Date().toISOString() });
  } catch (e) {
    set({ error: classify(e) });
  } finally {
    set({ syncing: false });
  }
}

let running: Promise<void> | null = null;
let again = false;

/**
 * Push then pull. Never throws; problems land in state.error. A call made while one is running
 * runs another round after it, so something typed meanwhile isn't left waiting.
 */
export function syncNow(): Promise<void> {
  if (running) {
    again = true;
    return running;
  }
  running = (async () => {
    do {
      again = false;
      await syncOnce();
    } while (again && !state.error);
  })().finally(() => {
    running = null;
  });
  return running;
}

/** A phone can say it is online on a connection that goes nowhere, so unsent work is retried. */
const RETRY_MS = 20_000;

async function retry(): Promise<void> {
  if (document.visibilityState !== 'visible' || !navigator.onLine || state.error?.kind === 'auth') return;
  if (state.error || (await pendingCount()) > 0) void syncNow();
}

let timer: ReturnType<typeof setTimeout> | undefined;
let started = false;

export async function initSync(): Promise<void> {
  if (started || !state.configured) return;
  started = true;
  onWrite(() => {
    clearTimeout(timer);
    timer = setTimeout(() => void (navigator.onLine && syncNow()), 3000);
  });
  window.addEventListener('online', () => void syncNow());
  setInterval(() => void retry(), RETRY_MS);
  document.addEventListener('visibilitychange', () => void (navigator.onLine && syncNow()));
  set({ lastSyncedAt: ((await db.meta.get('sync:lastSyncedAt'))?.value as string | undefined) ?? null });
  if (navigator.onLine) void syncNow();
}

/** The signed-in session's token, for our own server functions. null when there is none. */
export async function accessToken(): Promise<string | null> {
  if (!state.configured || !read(SIGNED_IN_KEY)) return null;
  const { data } = await (await client()).auth.getSession();
  return data.session?.access_token ?? null;
}

/** Email and password only; accounts are created in the Supabase dashboard. Returns a Nepali error or null. */
export async function signIn(email: string, password: string): Promise<string | null> {
  try {
    const sb = await client();
    const { data, error } = await sb.auth.signInWithPassword({ email: email.trim(), password });
    if (error || !data.session) return signInMessage(error);
    const owner = read(OWNER_KEY);
    if (owner && owner !== data.session.user.id) {
      await sb.auth.signOut({ scope: 'local' });
      return 'यो फोनमा अर्को खाताका प्रश्नपत्र छन्। पहिलेकै इमेलबाट लगइन गर्नुहोस्।';
    }
    const address = data.session.user.email ?? email.trim();
    write(OWNER_KEY, data.session.user.id);
    write(SIGNED_IN_KEY, address);
    set({ allowed: true, email: address, error: null });
    void syncNow();
    return null;
  } catch (e) {
    return signInMessage(e);
  }
}

/** Papers already on the phone stay reachable, even if the server can't be reached to sign in. */
export const skipLogin = () => set({ allowed: true });
export const showLogin = () => set({ allowed: false });

/** Signs out on this phone only. Papers stay on the phone. */
export async function signOut(): Promise<void> {
  try {
    await (await client()).auth.signOut({ scope: 'local' });
  } catch {
    write(AUTH_STORAGE_KEY, null);
  }
  await resetCursors(); // the next sign-in does a full pull
  write(SIGNED_IN_KEY, null);
  set({ allowed: false, email: null, error: null });
}
