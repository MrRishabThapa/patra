/**
 * POST /api/extract  { pages: [{ kind: 'image' | 'text', data }] }
 * Sends one set's pages to the AI and streams its answer straight back (server-sent events),
 * so a long answer doesn't time out. The prompt lives here: the app can only send pages.
 */
import { fail, gate, type Context } from '../_lib/http';
import { SYSTEM_PROMPT } from '../_lib/prompt';

const BASE = 'https://opencode.ai/inference/openai/v1';
const MODEL = 'deepseek-v4.1-flash';
export const MAX_PAGES = 10;
/** A full paper is about 6–10 thousand tokens; some providers refuse a limit above the model's own. */
const DEFAULT_MAX_TOKENS = 16000;
const MAX_BYTES = 12_000_000;
const MAX_TEXT = 60_000;

interface Page {
  kind?: unknown;
  data?: unknown;
}

type Part = { type: 'text'; text: string } | { type: 'image_url'; image_url: { url: string } };

function toParts(pages: Page[]): Part[] | null {
  const parts: Part[] = [{ type: 'text', text: `The ${pages.length} page(s) of one set follow. Reply with the JSON only.` }];
  for (const p of pages) {
    if (typeof p?.data !== 'string') return null;
    // only inline images: the provider must never be sent off to fetch an address
    if (p.kind === 'image' && /^data:image\/(jpeg|png|webp);base64,/.test(p.data)) parts.push({ type: 'image_url', image_url: { url: p.data } });
    else if (p.kind === 'text' && p.data.length <= MAX_TEXT) parts.push({ type: 'text', text: p.data });
    else return null;
  }
  return parts;
}

export async function onRequestPost(context: Context): Promise<Response> {
  const { request, env } = context;
  if (!env.OPENCODE_API_KEY) return fail(503, 'not-configured');
  if (Number(request.headers.get('content-length') ?? 0) > MAX_BYTES) return fail(413, 'too-big');

  const refused = await gate(context);
  if (refused) return refused;

  let parts: Part[] | null = null;
  try {
    const text = await request.text();
    if (text.length > MAX_BYTES) return fail(413, 'too-big');
    const { pages } = JSON.parse(text) as { pages?: Page[] };
    if (Array.isArray(pages) && pages.length > 0 && pages.length <= MAX_PAGES) parts = toParts(pages);
  } catch {
    /* answered below */
  }
  if (!parts) return fail(400, 'bad-request');

  let reply: Response;
  try {
    reply = await fetch(`${(env.AI_BASE_URL || BASE).replace(/\/+$/, '')}/chat/completions`, {
      method: 'POST',
      headers: { authorization: `Bearer ${env.OPENCODE_API_KEY}`, 'content-type': 'application/json' },
      body: JSON.stringify({
        model: env.AI_MODEL || MODEL,
        stream: true,
        temperature: 0,
        max_tokens: Number(env.AI_MAX_TOKENS) > 0 ? Number(env.AI_MAX_TOKENS) : DEFAULT_MAX_TOKENS,
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: parts },
        ],
      }),
    });
  } catch {
    return fail(502, 'server');
  }
  if (!reply.ok || !reply.body) {
    // shows up in `wrangler pages deployment tail`; the app only gets a code
    console.log('AI request failed', reply.status, (await reply.text().catch(() => '')).slice(0, 300));
    return fail(502, reply.status === 429 || reply.status === 402 ? 'quota' : 'ai');
  }
  return new Response(reply.body, { headers: { 'content-type': 'text/event-stream; charset=utf-8', 'cache-control': 'no-store' } });
}
