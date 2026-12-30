import type { RecEvent, SoundItem } from "./types";
import { clamp, uid } from "./utils";
import { soundDur } from "./builtin";

/* ===== builtin sound synthesis ===== */
const noiseCache = new WeakMap<BaseAudioContext, AudioBuffer>();
function noiseBuf(ctx: BaseAudioContext): AudioBuffer {
  const cached = noiseCache.get(ctx);
  if (cached) return cached;
  const b = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  noiseCache.set(ctx, b);
  return b;
}

export function synth(
  ctx: BaseAudioContext,
  dest: AudioNode,
  id: string,
  when: number,
  pitch: number,
  vol: number,
): number {
  const g = ctx.createGain();
  g.gain.value = vol;
  g.connect(dest);
  const osc = (
    type: OscillatorType,
    f0: number,
    f1: number,
    t0: number,
    dur: number,
    peak = 0.9,
  ) => {
    const o = ctx.createOscillator();
    const og = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0 * pitch, when + t0);
    if (f1) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1 * pitch), when + t0 + dur);
    og.gain.setValueAtTime(0, when + t0);
    og.gain.linearRampToValueAtTime(peak, when + t0 + 0.012);
    og.gain.exponentialRampToValueAtTime(0.001, when + t0 + dur);
    o.connect(og);
    og.connect(g);
    o.start(when + t0);
    o.stop(when + t0 + dur + 0.05);
    return o;
  };
  const noise = (t0: number, dur: number, freq: number, peak = 0.7, type: BiquadFilterType = "lowpass") => {
    const s = ctx.createBufferSource();
    s.buffer = noiseBuf(ctx);
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq * pitch;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(peak, when + t0);
    ng.gain.exponentialRampToValueAtTime(0.001, when + t0 + dur);
    s.connect(f);
    f.connect(ng);
    ng.connect(g);
    s.start(when + t0);
    s.stop(when + t0 + dur + 0.05);
  };
  switch (id) {
    case "pon": osc("sine", 540, 170, 0, 0.38); break;
    case "pin": osc("triangle", 880, 880, 0, 0.55); osc("sine", 1760, 1760, 0, 0.3, 0.25); break;
    case "pop": osc("square", 300, 900, 0, 0.16, 0.5); break;
    case "drum": noise(0, 0.28, 900, 0.8); osc("sine", 130, 60, 0, 0.42); break;
    case "bell":
      osc("sine", 1568, 1568, 0, 1.15, 0.6);
      osc("sine", 2093, 2093, 0, 0.8, 0.35);
      osc("sine", 2637, 2637, 0, 0.5, 0.2);
      break;
    case "marimba": osc("sine", 660, 660, 0, 0.45); osc("sine", 1980, 1980, 0, 0.12, 0.3); break;
    case "cat": {
      const o = osc("sawtooth", 620, 0, 0, 0.52, 0.4);
      o.frequency.setValueAtTime(620 * pitch, when);
      o.frequency.linearRampToValueAtTime(920 * pitch, when + 0.18);
      o.frequency.linearRampToValueAtTime(480 * pitch, when + 0.5);
      const f = ctx.createBiquadFilter();
      f.type = "lowpass";
      f.frequency.value = 1800;
      o.disconnect();
      o.connect(f);
      f.connect(g);
      break;
    }
    case "dog": osc("square", 240, 130, 0, 0.18, 0.55); osc("square", 240, 130, 0.24, 0.2, 0.55); break;
    case "bird": [0, 0.2, 0.4].forEach((t) => osc("sine", 2400, 3300, t, 0.16, 0.5)); break;
    case "frog": [0, 0.22, 0.44].forEach((t) => osc("square", 170, 120, t, 0.16, 0.5)); break;
    case "horn": osc("sawtooth", 370, 370, 0, 0.6, 0.32); osc("sawtooth", 466, 466, 0, 0.6, 0.32); break;
    case "whistle": {
      const o = osc("sine", 1750, 1750, 0, 0.65, 0.5);
      const lfo = ctx.createOscillator();
      const lg = ctx.createGain();
      lfo.frequency.value = 22;
      lg.gain.value = 90 * pitch;
      lfo.connect(lg);
      lg.connect(o.frequency);
      lfo.start(when);
      lfo.stop(when + 0.7);
      break;
    }
    default: osc("sine", 660, 440, 0, 0.4);
  }
  return soundDur(id);
}

/* ===== audio engine ===== */
let AC: AudioContext | null = null;
const bufferCache = new Map<string, AudioBuffer>();
const blobIds = new WeakMap<Blob, string>();
let activeNodes: AudioBufferSourceNode[] = [];

export function audioCtx(): AudioContext {
  if (!AC) {
    const Ctor = window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    AC = new Ctor();
  }
  if (AC.state === "suspended") void AC.resume();
  return AC;
}

function blobKey(blob: Blob): string {
  let id = blobIds.get(blob);
  if (!id) {
    id = uid();
    blobIds.set(blob, id);
  }
  return blob.size + ":" + blob.type + ":" + id;
}

async function decodeBlob(blob: Blob): Promise<AudioBuffer> {
  const key = blobKey(blob);
  const cached = bufferCache.get(key);
  if (cached) return cached;
  const buf = await audioCtx().decodeAudioData(await blob.arrayBuffer());
  bufferCache.set(key, buf);
  return buf;
}

export async function itemDuration(item: SoundItem, pitchMul = 1): Promise<number> {
  if (item.source === "builtin") return soundDur(item.builtinId);
  if (item.blob) {
    try {
      const b = await decodeBlob(item.blob);
      return b.duration / (pitchMul * Math.pow(2, (item.pitch || 0) / 12));
    } catch {
      return 0.5;
    }
  }
  return 0.5;
}

/** Play one sound item; returns duration in seconds. */
export async function playItem(item: SoundItem, pitchMul = 1, overlap = true): Promise<number> {
  const ctx = audioCtx();
  if (!overlap) {
    activeNodes.forEach((n) => {
      try { n.stop(); } catch { /* already stopped */ }
    });
    activeNodes = [];
  }
  const pitch = pitchMul * Math.pow(2, (item.pitch || 0) / 12);
  const vol = (item.volume ?? 80) / 100;
  if (item.source === "builtin") {
    const g = ctx.createGain();
    g.connect(ctx.destination);
    return synth(ctx, g, item.builtinId, ctx.currentTime, pitch, vol);
  }
  if (item.blob) {
    const buf = await decodeBlob(item.blob);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = pitch;
    const g = ctx.createGain();
    g.gain.value = vol;
    src.connect(g);
    g.connect(ctx.destination);
    src.start();
    activeNodes.push(src);
    return buf.duration / pitch;
  }
  return 0.3;
}

/* ===== WAV encode / recording render ===== */
function wavBlob(buffer: AudioBuffer): Blob {
  const ch = Math.min(2, buffer.numberOfChannels);
  const sr = buffer.sampleRate;
  const len = buffer.length;
  const out = new DataView(new ArrayBuffer(44 + len * ch * 2));
  const wstr = (o: number, s: string) => {
    for (let i = 0; i < s.length; i++) out.setUint8(o + i, s.charCodeAt(i));
  };
  wstr(0, "RIFF"); out.setUint32(4, 36 + len * ch * 2, true); wstr(8, "WAVEfmt ");
  out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, ch, true);
  out.setUint32(24, sr, true); out.setUint32(28, sr * ch * 2, true);
  out.setUint16(32, ch * 2, true); out.setUint16(34, 16, true);
  wstr(36, "data"); out.setUint32(40, len * ch * 2, true);
  const chans: Float32Array[] = [];
  for (let c = 0; c < ch; c++) chans.push(buffer.getChannelData(c));
  let o = 44;
  for (let i = 0; i < len; i++) {
    for (let c = 0; c < ch; c++) {
      out.setInt16(o, clamp(chans[c][i], -1, 1) * 32767, true);
      o += 2;
    }
  }
  return new Blob([out.buffer], { type: "audio/wav" });
}

/** events (t = seconds from first tap) -> trimmed WAV blob + duration. */
export async function renderRecording(
  events: RecEvent[],
): Promise<{ blob: Blob; duration: number }> {
  const sr = 44100;
  let end = 0;
  const prepared: (RecEvent & { tail: number })[] = [];
  for (const ev of events) {
    const dur = await itemDuration(ev.item, ev.pitchMul || 1);
    const tail = Math.min(dur, 4);
    prepared.push({ ...ev, tail });
    end = Math.max(end, ev.t + tail);
  }
  end += 0.08;
  const off = new OfflineAudioContext(2, Math.ceil(end * sr), sr);
  for (const ev of prepared) {
    const item = ev.item;
    const pitch = (ev.pitchMul || 1) * Math.pow(2, (item.pitch || 0) / 12);
    const vol = (item.volume ?? 80) / 100;
    const g = off.createGain();
    g.gain.value = 1;
    g.connect(off.destination);
    const dur = await itemDuration(item, ev.pitchMul || 1);
    if (dur > 4) {
      g.gain.setValueAtTime(1, ev.t + 3.6);
      g.gain.linearRampToValueAtTime(0, ev.t + 4);
    }
    if (item.source === "builtin") {
      synth(off, g, item.builtinId, ev.t, pitch, vol);
    } else if (item.blob) {
      const buf = await off.decodeAudioData(await item.blob.arrayBuffer());
      const src = off.createBufferSource();
      src.buffer = buf;
      src.playbackRate.value = pitch;
      const ig = off.createGain();
      ig.gain.value = vol;
      src.connect(ig);
      ig.connect(g);
      src.start(ev.t);
    }
  }
  const rendered = await off.startRendering();
  return { blob: wavBlob(rendered), duration: end };
}
