/** Shared by the Pages Functions: replies, the sign-in check and the usage limit. */

export interface Env {
  /** the secret key for the AI provider */
  OPENCODE_API_KEY?: string;
  /** the same two public values the app is built with */
  SUPABASE_URL?: string;
  SUPABASE_ANON_KEY?: string;
  /** optional: any OpenAI-compatible endpoint and model */
  AI_BASE_URL?: string;
  AI_MODEL?: string;
  AI_MAX_TOKENS?: string;
}

export interface Context {
  request: Request;
  env: Env;
}

/** `error` is a code; the app has the Nepali wording for each. */
export const fail = (status: number, error: string) => Response.json({ error }, { status, headers: { 'cache-control': 'no-store' } });

/**
 * Only a signed-in user may spend the quota. Returns a reply to send when the request is refused,
 * or null when it may go ahead (and has been counted).
 */
export async function gate({ request, env }: Context): Promise<Response | null> {
  if (!env.SUPABASE_URL || !env.SUPABASE_ANON_KEY) return fail(503, 'not-configured');
  const authorization = request.headers.get('authorization') ?? '';
  if (!/^Bearer \S+$/.test(authorization)) return fail(401, 'auth');
  const base = env.SUPABASE_URL.replace(/\/+$/, '');
  const headers = { apikey: env.SUPABASE_ANON_KEY, authorization };
  try {
    const user = await fetch(`${base}/auth/v1/user`, { headers });
    if (!user.ok) return fail(401, 'auth');
    // counts the call in the database as this user; false when over the limit
    const claim = await fetch(`${base}/rest/v1/rpc/claim_ai_call`, { method: 'POST', headers: { ...headers, 'content-type': 'application/json' }, body: '{}' });
    if (!claim.ok) return fail(503, 'not-configured');
    if ((await claim.json()) !== true) return fail(429, 'limit');
  } catch {
    return fail(502, 'server');
  }
  return null;
}
