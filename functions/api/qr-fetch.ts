/**
 * POST /api/qr-fetch  { url }
 * Follows the address in a book's QR code. A page of Nepali text, an image or a PDF is passed on;
 * anything else (a video, an app, a login page) is reported as unusable.
 */
import { fail, gate, type Context } from '../_lib/http';

const MAX_BYTES = 8_000_000;
const MAX_HTML = 1_500_000;
const TIMEOUT = 15_000;

/** Public web addresses only: no other schemes, ports, bare names or IP addresses. */
export function safeUrl(raw: string, base?: string): URL | null {
  let url: URL;
  try {
    url = new URL(raw, base);
  } catch {
    return null;
  }
  const host = url.hostname.toLowerCase().replace(/\.$/, '');
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.port) return null;
  if (!host.includes('.') || host.startsWith('[') || /^[\d.]+$/.test(host)) return null;
  if (/(^|\.)(localhost|local|internal|lan|home|arpa)$/.test(host)) return null;
  return url;
}

/** Follows up to four redirects, checking every address on the way. */
async function get(start: URL, signal: AbortSignal): Promise<{ response: Response; url: URL } | null> {
  let url = start;
  for (let hop = 0; hop < 5; hop++) {
    const response = await fetch(url.href, { redirect: 'manual', signal, headers: { 'user-agent': 'Mozilla/5.0 (compatible; Patra/1.2)' } });
    if (response.status < 300 || response.status >= 400) return { response, url };
    const next = safeUrl(response.headers.get('location') ?? '', url.href);
    if (!next) return null;
    url = next;
  }
  return null;
}

async function readCapped(response: Response, limit: number): Promise<Uint8Array | null> {
  const chunks: Uint8Array[] = [];
  let size = 0;
  const reader = response.body?.getReader();
  while (reader) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > limit) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  const out = new Uint8Array(size);
  let at = 0;
  for (const c of chunks) {
    out.set(c, at);
    at += c.length;
  }
  return out;
}

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

export function htmlToText(html: string): string {
  return html
    .replace(/<(script|style|noscript|nav|header|footer|svg)\b[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<(br|\/p|\/div|\/li|\/h\d|\/tr)\b[^>]*>/gi, '\n')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&(#x?[0-9a-f]+|\w+);/gi, (all, e: string) => {
      if (e[0] !== '#') return ENTITIES[e.toLowerCase()] ?? all;
      const code = e[1]?.toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : Number(e.slice(1));
      return code <= 0x10ffff ? String.fromCodePoint(code) : all;
    })
    .replace(/[ \t]+/g, ' ')
    .replace(/\s*\n\s*/g, '\n')
    .trim();
}

/** Enough Devanagari to be a question paper rather than a menu or two. */
const looksNepali = (text: string) => (text.match(/[ऀ-ॿ]/g)?.length ?? 0) >= 400;

const pass = (kind: 'image' | 'pdf', type: string, body: Uint8Array) =>
  new Response(body as unknown as BodyInit, { headers: { 'content-type': type, 'x-patra-kind': kind, 'cache-control': 'no-store' } });

async function load(url: URL, signal: AbortSignal, followPdf: boolean): Promise<Response> {
  const got = await get(url, signal);
  if (!got || !got.response.ok) return fail(422, 'unusable');
  const type = (got.response.headers.get('content-type') ?? '').split(';')[0].trim().toLowerCase();

  if (/^image\/(jpeg|png|webp)$/.test(type) || type === 'application/pdf') {
    const bytes = await readCapped(got.response, MAX_BYTES);
    return bytes ? pass(type === 'application/pdf' ? 'pdf' : 'image', type, bytes) : fail(413, 'too-big');
  }
  if (type !== 'text/html' && type !== 'text/plain') return fail(422, 'unusable');

  const bytes = await readCapped(got.response, MAX_HTML);
  if (!bytes) return fail(422, 'unusable');
  const html = new TextDecoder().decode(bytes);
  const text = type === 'text/plain' ? html : htmlToText(html);
  if (looksNepali(text)) return Response.json({ kind: 'text', text: text.slice(0, 55_000) }, { headers: { 'x-patra-kind': 'text', 'cache-control': 'no-store' } });
  // many download pages are just a link to the PDF
  const link = followPdf ? /href\s*=\s*["']([^"']+\.pdf(?:\?[^"']*)?)["']/i.exec(html)?.[1] : undefined;
  const pdf = link ? safeUrl(link.replace(/&amp;/g, '&'), got.url.href) : null;
  return pdf ? load(pdf, signal, false) : fail(422, 'unusable');
}

export async function onRequestPost(context: Context): Promise<Response> {
  const refused = await gate(context);
  if (refused) return refused;
  let url: URL | null = null;
  try {
    const body = (await context.request.json()) as { url?: unknown };
    if (typeof body.url === 'string' && body.url.length < 2000) url = safeUrl(body.url.trim());
  } catch {
    return fail(400, 'bad-request');
  }
  if (!url) return fail(422, 'unusable');
  try {
    return await load(url, AbortSignal.timeout(TIMEOUT), true);
  } catch {
    return fail(422, 'unusable');
  }
}
