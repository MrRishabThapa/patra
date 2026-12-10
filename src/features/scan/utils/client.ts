/**
 * Talks to our two server functions. A set is read in the background: she can leave the screen
 * and come back. Messages are the Nepali keys the screens translate.
 */
import { db } from '../../../core/db/db';
import { addPage, pagesOf, saveExtracted, saveSet } from '../../../core/db/drafts';
import { parseExtraction } from '../../../core/domain/extract';
import { accessToken } from '../../sync/utils/controller';
import { toPageImage } from './images';

export const MAX_PAGES = 10;

/** Marks a set whose AI answer stopped before the end. */
export const cutKey = (setId: string) => `cut:${setId}`;

export const NEEDS_INTERNET = 'स्क्यान गर्न इन्टरनेट चाहिन्छ';

const MESSAGES: Record<string, string> = {
  auth: 'स्क्यान गर्न सेटिङबाट लगइन गर्नुहोस्।',
  'not-configured': 'AI अझै जोडिएको छैन। ऋषभलाई भन्नुहोस्।',
  limit: 'धेरै पटक स्क्यान भयो। एक घण्टापछि फेरि गर्नुहोस्।',
  quota: 'AI को सीमा सकियो। ऋषभलाई भन्नुहोस्।',
  'too-big': 'पानाहरू धेरै ठूला भए। थोरै पाना राखेर फेरि गर्नुहोस्।',
  unusable: 'यो QR मा प्रश्नपत्र भेटिएन। पानाको फोटो खिच्नुहोस्।',
  empty: 'यी पानाबाट प्रश्न पढ्न सकिएन। उज्यालोमा सीधा फोटो खिचेर फेरि गर्नुहोस्।',
  server: 'AI सम्म पुग्न सकिएन। केही बेरपछि फेरि प्रयास गर्नुहोस्।',
};

export class ScanError extends Error {
  constructor(public code: string) {
    super(MESSAGES[code] ?? (code === 'offline' ? NEEDS_INTERNET : MESSAGES.server));
  }
}

async function post(path: string, body: unknown): Promise<Response> {
  if (!navigator.onLine) throw new ScanError('offline');
  const token = await accessToken().catch(() => null);
  if (!token) throw new ScanError('auth');
  let response: Response;
  try {
    response = await fetch(path, { method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body: JSON.stringify(body) });
  } catch {
    throw new ScanError('offline');
  }
  if (!response.ok) {
    const code = await response.json().then((j: { error?: string }) => j.error, () => undefined);
    throw new ScanError(code ?? 'server');
  }
  return response;
}

/**
 * Collects an OpenAI-style event stream; throws if it stops before the model has finished.
 * `cut` is true when the model ran out of room (finish reason "length"): the end is missing.
 */
export async function readStream(body: ReadableStream<Uint8Array>, onText: (all: string) => void): Promise<{ text: string; cut: boolean }> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let pending = '';
  let text = '';
  let finished = false;
  let cut = false;
  for (;;) {
    const { done, value } = await reader.read();
    pending += done ? '\n' : decoder.decode(value, { stream: true });
    const lines = pending.split('\n');
    pending = lines.pop() ?? '';
    for (const line of lines) {
      const data = line.startsWith('data:') ? line.slice(5).trim() : '';
      if (data === '[DONE]') finished = true;
      else if (data) {
        let event: { choices?: { delta?: { content?: string }; finish_reason?: string | null }[]; error?: unknown };
        try {
          event = JSON.parse(data);
        } catch {
          continue;
        }
        if (event.error) throw new ScanError('server');
        text += event.choices?.[0]?.delta?.content ?? '';
        const why = event.choices?.[0]?.finish_reason;
        if (why) finished = true;
        if (why === 'length') cut = true;
        onText(text);
      }
    }
    if (done) break;
  }
  if (!finished) throw new ScanError('server');
  return { text, cut };
}

/* ---------- reading a set ---------- */

export interface Reading {
  /** questions seen so far */
  found: number;
  error?: string;
}

let state: ReadonlyMap<string, Reading> = new Map();
const subs = new Set<() => void>();
function set(id: string, value: Reading | null): void {
  const next = new Map(state);
  if (value) next.set(id, value);
  else next.delete(id);
  state = next;
  subs.forEach((f) => f());
}
export const readings = () => state;
export const subscribeReadings = (f: () => void) => {
  subs.add(f);
  return () => void subs.delete(f);
};

export const isReading = (id: string) => !!state.get(id) && !state.get(id)!.error;

export async function readSet(setId: string): Promise<void> {
  if (isReading(setId)) return;
  set(setId, { found: 0 });
  try {
    const row = await db.question_sets.get(setId);
    const pages = await pagesOf(setId);
    if (!row || !pages.length) return set(setId, null);
    if (!navigator.onLine) {
      await saveSet(setId, { status: 'queued' });
      return set(setId, null);
    }
    const response = await post('/api/extract', { pages: pages.map(({ kind, data }) => ({ kind, data })) });
    const { text, cut } = await readStream(response.body!, (all) => set(setId, { found: all.match(/"no"\s*:/g)?.length ?? 0 }));
    const found = parseExtraction(text);
    if (!found.length) throw new ScanError('empty');
    // she may have deleted the set while it was being read
    const now = await db.question_sets.get(setId);
    if (now && !now.deleted_at) {
      await saveExtracted(now, found);
      // remembered on this phone until she approves or reads again
      if (cut) await db.meta.put({ key: cutKey(setId), value: true });
      else await db.meta.delete(cutKey(setId));
    }
    set(setId, null);
  } catch (e) {
    const error = e instanceof ScanError ? e : new ScanError('server');
    await saveSet(setId, { status: error.code === 'offline' ? 'queued' : 'error' });
    set(setId, error.code === 'offline' ? null : { found: 0, error: error.message });
  }
}

/* ---------- QR ---------- */

/** Fetches what the QR points to and adds it to the set as pages. */
export async function addFromLink(setId: string, link: string): Promise<void> {
  if (!/^https?:\/\//i.test(link.trim())) throw new ScanError('unusable');
  const response = await post('/api/qr-fetch', { url: link.trim() });
  const kind = response.headers.get('x-patra-kind');
  const room = MAX_PAGES - (await pagesOf(setId)).length;
  if (room <= 0) throw new ScanError('too-big');
  try {
    if (kind === 'text') await addPage(setId, 'text', ((await response.json()) as { text: string }).text, 'qr');
    else if (kind === 'image') await addPage(setId, 'image', await toPageImage(await response.blob()), 'qr');
    else if (kind === 'pdf') {
      const { pdfToImages } = await import('./pdf');
      for (const page of (await pdfToImages(await response.blob(), room)).pages) await addPage(setId, 'image', page, 'qr');
    } else throw new ScanError('unusable');
  } catch (e) {
    throw e instanceof ScanError ? e : new ScanError('unusable');
  }
}
