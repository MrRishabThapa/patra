import { describe, expect, it } from 'vitest';
import { readStream, ScanError } from '../utils/client';

const stream = (chunks: string[]) =>
  new ReadableStream<Uint8Array>({
    start(c) {
      for (const x of chunks) c.enqueue(new TextEncoder().encode(x));
      c.close();
    },
  });
const delta = (s: string) => `data: ${JSON.stringify({ choices: [{ delta: { content: s } }] })}\n\n`;

describe('reading the AI stream', () => {
  it('joins the pieces, even when an event or a Devanagari letter is split across chunks', async () => {
    const whole = new TextEncoder().encode(delta('नेपाल') + delta(' पत्र') + 'data: [DONE]\n\n');
    // the first cut falls inside the first Devanagari letter (3 bytes)
    const body = new ReadableStream<Uint8Array>({
      start(c) {
        c.enqueue(whole.slice(0, 41));
        c.enqueue(whole.slice(41, 90));
        c.enqueue(whole.slice(90));
        c.close();
      },
    });
    const seen: string[] = [];
    expect(await readStream(body, (t) => seen.push(t))).toEqual({ text: 'नेपाल पत्र', cut: false });
    expect(seen.at(-1)).toBe('नेपाल पत्र');
  });

  it('accepts a finish reason without [DONE]', async () => {
    const done = `data: ${JSON.stringify({ choices: [{ delta: {}, finish_reason: 'stop' }] })}\n\n`;
    expect(await readStream(stream([delta('अ'), done]), () => {})).toEqual({ text: 'अ', cut: false });
  });

  it('says so when the model ran out of room, because the end of the answer is missing', async () => {
    const done = `data: ${JSON.stringify({ choices: [{ delta: {}, finish_reason: 'length' }] })}\n\n`;
    expect(await readStream(stream([delta('अधुरो'), done, 'data: [DONE]\n\n']), () => {})).toEqual({ text: 'अधुरो', cut: true });
  });

  it('fails when the stream stops early, so half an answer is never saved', async () => {
    await expect(readStream(stream([delta('आधा')]), () => {})).rejects.toBeInstanceOf(ScanError);
    await expect(readStream(stream(['data: {"error":{"message":"x"}}\n\n']), () => {})).rejects.toBeInstanceOf(ScanError);
  });
});
