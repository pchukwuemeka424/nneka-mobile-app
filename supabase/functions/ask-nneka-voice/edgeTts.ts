// Minimal Microsoft Edge read-aloud client (neural voices, no API key) over Deno.connectTls.
// Supabase Edge Runtime's standard `new WebSocket(url)` does not accept custom headers, and
// Microsoft requires Origin + User-Agent on the WebSocket upgrade handshake.

const TRUSTED_CLIENT_TOKEN = '6A5AA1D4EAFF4E9FB37E23D68491D6F4';
const HOST = 'speech.platform.bing.com';
const PATH = '/consumer/speech/synthesize/readaloud/edge/v1';
const GEC_VERSION = '2-143.0.3650.96';
const ORIGIN = 'chrome-extension://jdiccldimpdaibmpdkjnbmckianbfold';
const USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0';

const EDGE_COPYRIGHT = 'Copyright (C) Microsoft Corporation. All rights reserved.';
const SWAP_FIRST_WORD = { swappedWord: 0xef0569fb, swappedSum: 0x76f50f34, swappedProduct: 0xc3efea97 };
const SWAP_SECOND_WORD = { swappedWord: 0xc31713db, swappedSum: 0x1881ce3c, swappedProduct: 0x35bd1ec9 };
const MIX_FIRST_WORD = [0xcf98b111, 0x87085b9f, 0x12ceb96d, 0x257e1d83];
const MIX_SECOND_WORD = [0xa27416f5, 0xd38396ff, 0x7c932b89, 0xbfa49f69];

type SwapMultipliers = { swappedWord: number; swappedSum: number; swappedProduct: number };

function swapHalves(value: number): number {
  return ((value << 16) | (value >>> 16)) >>> 0;
}

function swapTerm(word: number, key: number, m: SwapMultipliers): number {
  const sum = Math.imul(word, key) + Math.imul(swapHalves(word), m.swappedWord);
  const product = Math.imul(swapHalves(sum), m.swappedSum) >>> 0;
  return (Math.imul(swapHalves(product), m.swappedProduct) + product) >>> 0;
}

function swapAndMultiply(value: number, multipliers: number[]): number {
  for (const multiplier of multipliers) value = Math.imul(swapHalves(value), multiplier) >>> 0;
  return value;
}

function cs64(message: Uint8Array, digest: Uint8Array): Uint8Array {
  const digestView = new DataView(digest.buffer, digest.byteOffset, digest.byteLength);
  const firstKey = (digestView.getUint32(0, true) | 1) >>> 0;
  const secondKey = (digestView.getUint32(4, true) | 1) >>> 0;
  const padded = new Uint8Array(Math.ceil(message.length / 8) * 8);
  padded.set(message);
  const words = new DataView(padded.buffer);
  let swapSum = 0;
  let lastSwap = 0;
  let mix = 0;
  let mixSum = 0;
  for (let offset = 0; offset < padded.length; offset += 8) {
    const firstWord = words.getUint32(offset, true);
    const secondWord = words.getUint32(offset + 4, true);
    const firstSwap = swapTerm(firstWord, firstKey, SWAP_FIRST_WORD);
    lastSwap = swapTerm(secondWord, secondKey, SWAP_SECOND_WORD);
    swapSum = (swapSum + firstSwap + lastSwap) >>> 0;
    mix = swapAndMultiply(Math.imul(mix + firstWord, firstKey), MIX_FIRST_WORD);
    mixSum = (mixSum + mix) >>> 0;
    mix = swapAndMultiply(Math.imul(mix + secondWord, secondKey), MIX_SECOND_WORD);
    mixSum = (mixSum + mix) >>> 0;
  }
  const checksum = new Uint8Array(8);
  const view = new DataView(checksum.buffer);
  view.setUint32(0, (lastSwap ^ mix) >>> 0, true);
  view.setUint32(4, (swapSum ^ mixSum) >>> 0, true);
  return checksum;
}

function toUpperHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('').toUpperCase();
}

async function secMsGec(): Promise<string> {
  const ticks = Math.floor(Date.now() / 1000) + 11644473600;
  const rounded = ticks - (ticks % 300);
  const message = new TextEncoder().encode(EDGE_COPYRIGHT + `${rounded * 10000000}${TRUSTED_CLIENT_TOKEN}`);
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', message));
  return `${toUpperHex(cs64(message, digest))}-${toUpperHex(digest)}`;
}

function randomHex(bytes: number): string {
  const arr = new Uint8Array(bytes);
  crypto.getRandomValues(arr);
  return Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('');
}

function randomWsKey(): string {
  const arr = new Uint8Array(16);
  crypto.getRandomValues(arr);
  return btoa(String.fromCharCode(...arr));
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function voiceLocale(voice: string): string {
  return /\b[a-z]{2,}-[A-Z]{2}\b/.exec(voice)?.[0] ?? 'en-US';
}

function encodeClientFrame(opcode: number, payload: Uint8Array): Uint8Array {
  const len = payload.length;
  const headerLen = len < 126 ? 2 : len < 65536 ? 4 : 10;
  const frame = new Uint8Array(headerLen + 4 + len);
  frame[0] = 0x80 | opcode;
  if (len < 126) {
    frame[1] = 0x80 | len;
  } else if (len < 65536) {
    frame[1] = 0x80 | 126;
    frame[2] = (len >> 8) & 0xff;
    frame[3] = len & 0xff;
  } else {
    frame[1] = 0x80 | 127;
    const view = new DataView(frame.buffer);
    view.setBigUint64(2, BigInt(len), false);
  }
  const mask = new Uint8Array(4);
  crypto.getRandomValues(mask);
  frame.set(mask, headerLen);
  for (let i = 0; i < len; i++) {
    frame[headerLen + 4 + i] = payload[i] ^ mask[i & 3];
  }
  return frame;
}

class BufferedReader {
  private buf = new Uint8Array(0);
  constructor(private readonly conn: Deno.Conn) {}

  async readExact(n: number): Promise<Uint8Array> {
    while (this.buf.length < n) {
      const tmp = new Uint8Array(Math.max(4096, n - this.buf.length));
      const read = await this.conn.read(tmp);
      if (read === null) throw new Error('edge tts connection closed unexpectedly');
      const next = new Uint8Array(this.buf.length + read);
      next.set(this.buf);
      next.set(tmp.subarray(0, read), this.buf.length);
      this.buf = next;
    }
    const out = this.buf.subarray(0, n);
    this.buf = this.buf.subarray(n);
    return out;
  }

  async readUntilCrlfCrlf(): Promise<string> {
    const decoder = new TextDecoder();
    while (true) {
      for (let i = 0; i <= this.buf.length - 4; i++) {
        if (
          this.buf[i] === 13 &&
          this.buf[i + 1] === 10 &&
          this.buf[i + 2] === 13 &&
          this.buf[i + 3] === 10
        ) {
          const head = decoder.decode(this.buf.subarray(0, i));
          this.buf = this.buf.subarray(i + 4);
          return head;
        }
      }
      const tmp = new Uint8Array(4096);
      const read = await this.conn.read(tmp);
      if (read === null) throw new Error('edge tts closed during handshake');
      const next = new Uint8Array(this.buf.length + read);
      next.set(this.buf);
      next.set(tmp.subarray(0, read), this.buf.length);
      this.buf = next;
    }
  }
}

async function writeAll(conn: Deno.Conn, data: Uint8Array): Promise<void> {
  let offset = 0;
  while (offset < data.length) {
    offset += await conn.write(data.subarray(offset));
  }
}

export interface EdgeTtsOptions {
  rate?: string;
  pitch?: string;
  timeoutMs?: number;
}

/** Synthesises `text` with a Microsoft neural voice and returns MP3 bytes. */
export async function edgeTts(text: string, voice: string, options: EdgeTtsOptions = {}): Promise<Uint8Array> {
  const { rate = '-4%', pitch = '+0Hz', timeoutMs = 20000 } = options;
  const query = `TrustedClientToken=${TRUSTED_CLIENT_TOKEN}&Sec-MS-GEC=${await secMsGec()}&Sec-MS-GEC-Version=${GEC_VERSION}&ConnectionId=${randomHex(16)}`;
  const requestId = randomHex(16);
  const ssml =
    `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xmlns:mstts="https://www.w3.org/2001/mstts" xml:lang="${voiceLocale(voice)}">` +
    `<voice name="${voice}"><prosody pitch="${pitch}" rate="${rate}" volume="+0%">${escapeXml(text)}</prosody></voice></speak>`;

  const conn = await Deno.connectTls({ hostname: HOST, port: 443 });
  const timer = setTimeout(() => {
    try {
      conn.close();
    } catch {
      // ignore
    }
  }, timeoutMs);

  try {
    const encoder = new TextEncoder();
    const decoder = new TextDecoder();
    const handshake =
      `GET ${PATH}?${query} HTTP/1.1\r\n` +
      `Host: ${HOST}\r\n` +
      `Upgrade: websocket\r\n` +
      `Connection: Upgrade\r\n` +
      `Sec-WebSocket-Key: ${randomWsKey()}\r\n` +
      `Sec-WebSocket-Version: 13\r\n` +
      `Origin: ${ORIGIN}\r\n` +
      `User-Agent: ${USER_AGENT}\r\n\r\n`;
    await writeAll(conn, encoder.encode(handshake));

    const reader = new BufferedReader(conn);
    const respHead = await reader.readUntilCrlfCrlf();
    if (!respHead.startsWith('HTTP/1.1 101')) {
      throw new Error(`edge tts handshake rejected: ${respHead.split('\r\n')[0]}`);
    }

    const stamp = new Date().toString();
    const cfg =
      `X-Timestamp:${stamp}\r\nContent-Type:application/json; charset=utf-8\r\nPath:speech.config\r\n\r\n` +
      JSON.stringify({
        context: {
          synthesis: {
            audio: {
              metadataoptions: { sentenceBoundaryEnabled: 'false', wordBoundaryEnabled: 'false' },
              outputFormat: 'audio-24khz-48kbitrate-mono-mp3',
            },
          },
        },
      });
    const ssmlMsg =
      `X-RequestId:${requestId}\r\nContent-Type:application/ssml+xml\r\nX-Timestamp:${stamp}Z\r\nPath:ssml\r\n\r\n${ssml}`;

    await writeAll(conn, encodeClientFrame(0x1, encoder.encode(cfg)));
    await writeAll(conn, encodeClientFrame(0x1, encoder.encode(ssmlMsg)));

    const chunks: Uint8Array[] = [];
    while (true) {
      const hdr = await reader.readExact(2);
      const opcode = hdr[0] & 0x0f;
      const masked = (hdr[1] & 0x80) !== 0;
      let len = hdr[1] & 0x7f;
      if (len === 126) {
        const ext = await reader.readExact(2);
        len = (ext[0] << 8) | ext[1];
      } else if (len === 127) {
        const ext = await reader.readExact(8);
        len = Number(new DataView(ext.buffer, ext.byteOffset, 8).getBigUint64(0, false));
      }
      const maskKey = masked ? await reader.readExact(4) : null;
      const payload = await reader.readExact(len);
      if (maskKey) {
        for (let i = 0; i < payload.length; i++) payload[i] ^= maskKey[i & 3];
      }

      if (opcode === 0x8) break;
      if (opcode === 0x9) {
        await writeAll(conn, encodeClientFrame(0xa, payload));
        continue;
      }
      if (opcode === 0x1) {
        const msg = decoder.decode(payload);
        if (msg.includes('Path:turn.end')) break;
      } else if (opcode === 0x2 && payload.length >= 2) {
        const headerLen = (payload[0] << 8) | payload[1];
        const header = decoder.decode(payload.subarray(2, 2 + headerLen));
        if (header.includes('Path:audio')) {
          const audio = payload.subarray(2 + headerLen);
          if (audio.length) chunks.push(audio);
        }
      }
    }

    const total = chunks.reduce((sum, c) => sum + c.length, 0);
    if (!total) throw new Error('edge tts returned no audio');
    const merged = new Uint8Array(total);
    let offset = 0;
    for (const c of chunks) {
      merged.set(c, offset);
      offset += c.length;
    }
    return merged;
  } finally {
    clearTimeout(timer);
    try {
      conn.close();
    } catch {
      // ignore
    }
  }
}
