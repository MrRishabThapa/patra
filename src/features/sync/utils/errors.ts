export type SyncErrorKind = 'offline' | 'auth' | 'paused' | 'schema' | 'server';

export class SyncError extends Error {
  constructor(public kind: SyncErrorKind, message: string) {
    super(message);
  }
}

export const MESSAGES: Record<SyncErrorKind, string> = {
  offline: 'इन्टरनेट छैन। तपाईंको काम फोनमा सुरक्षित छ; पछि आफैँ सिङ्क हुन्छ।',
  auth: 'लगइनको अवधि सकियो। सिङ्क गर्न सेटिङबाट फेरि लगइन गर्नुहोस्।',
  paused: 'सर्भर अहिले बन्द (paused) छ। ऋषभलाई भन्नुहोस्। तपाईंको काम फोनमा सुरक्षित छ।',
  schema: 'सर्भरमा अद्यावधिक बाँकी छ। ऋषभलाई भन्नुहोस्। तपाईंको काम फोनमा सुरक्षित छ।',
  server: 'सिङ्क पूरा भएन। तपाईंको काम फोनमा सुरक्षित छ; केही बेरपछि फेरि प्रयास गर्नुहोस्।',
};

const make = (kind: SyncErrorKind) => new SyncError(kind, MESSAGES[kind]);

/** Turns anything thrown by fetch or supabase-js into a Nepali SyncError. */
export function classify(e: unknown, status?: number): SyncError {
  if (e instanceof SyncError) return e;
  const err = (e ?? {}) as { message?: string; code?: string; status?: number; name?: string };
  const msg = `${err.message ?? ''}`.toLowerCase();
  const st = status ?? err.status;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return make('offline');
  if (st === 540 || /paus(ed|ing)/.test(msg)) return make('paused');
  if (err.name === 'TypeError' || /failed to fetch|load failed|network ?error|fetch failed/.test(msg)) return make('offline');
  if (st === 401 || st === 403 || err.code === 'PGRST301' || err.code === 'PGRST303' || /jwt|not authenticated|refresh token|session/.test(msg)) return make('auth');
  if (['PGRST204', 'PGRST205', '42703', '42P01'].includes(err.code ?? '') || /schema cache|does not exist/.test(msg)) return make('schema');
  return make('server');
}

export function signInMessage(e: unknown): string {
  const msg = `${(e as { message?: string })?.message ?? ''}`.toLowerCase();
  if (/invalid login|invalid credentials|invalid grant/.test(msg)) return 'इमेल वा पासवर्ड मिलेन।';
  if (/email not confirmed/.test(msg)) return 'यो इमेल अझै पुष्टि भएको छैन। ऋषभलाई भन्नुहोस्।';
  if (/rate limit|too many/.test(msg)) return 'धेरै पटक प्रयास भयो। केही बेरपछि फेरि गर्नुहोस्।';
  const c = classify(e);
  return c.kind === 'offline' ? 'लगइन गर्न इन्टरनेट चाहिन्छ।' : c.kind === 'paused' ? c.message : 'लगइन हुन सकेन। फेरि प्रयास गर्नुहोस्।';
}
