// Dev only: renders the soundtrack and every sound effect offline to WAV files in
// audio-preview/ (via the dev server), and reports peak/loudness so the mix can be checked.
// Run from the console: await __game.audioPreview()

import { Dsp, rng } from './dsp';
import { makeImpulse } from './mixer';
import { Song } from './music';
import { SOUNDS, type SoundId } from './sounds';
import { TRACKS } from './tracks';

const SR = 44100;

function wav(chans: Float32Array[]): Blob {
  const n = chans[0].length;
  const buf = new ArrayBuffer(44 + n * chans.length * 2);
  const v = new DataView(buf);
  const str = (o: number, s: string) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  str(0, 'RIFF'); v.setUint32(4, 36 + n * chans.length * 2, true); str(8, 'WAVE');
  str(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, chans.length, true);
  v.setUint32(24, SR, true); v.setUint32(28, SR * chans.length * 2, true); v.setUint16(32, chans.length * 2, true); v.setUint16(34, 16, true);
  str(36, 'data'); v.setUint32(40, n * chans.length * 2, true);
  let o = 44;
  for (let i = 0; i < n; i++) {
    for (const c of chans) { v.setInt16(o, Math.max(-1, Math.min(1, c[i])) * 32767, true); o += 2; }
  }
  return new Blob([buf], { type: 'audio/wav' });
}

function stats(chans: Float32Array[]): { peakDb: number; rmsDb: number } {
  let peak = 0, sum = 0, n = 0;
  for (const c of chans) for (let i = 0; i < c.length; i++) { const x = Math.abs(c[i]); peak = Math.max(peak, x); sum += x * x; n++; }
  const db = (x: number) => Math.round(20 * Math.log10(Math.max(x, 1e-6)) * 10) / 10;
  return { peakDb: db(peak), rmsDb: db(Math.sqrt(sum / n)) };
}

async function upload(name: string, chans: Float32Array[]): Promise<void> {
  await fetch(`/__dev/save-audio?name=${encodeURIComponent(name)}`, { method: 'POST', body: wav(chans) });
}

async function renderSong(id: string, seconds: number): Promise<Float32Array[]> {
  const ctx = new OfflineAudioContext(2, Math.round(SR * seconds), SR);
  // Same master chain as the game: music → limiter, with the music reverb.
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -10; limiter.knee.value = 8; limiter.ratio.value = 6; limiter.attack.value = 0.003; limiter.release.value = 0.2;
  limiter.connect(ctx.destination);
  const music = ctx.createGain();
  music.gain.value = 0.6 ** 2 * 0.8 * 2.2; // default music volume, lifted so the preview isn't quiet
  music.connect(limiter);
  const verb = ctx.createConvolver();
  verb.buffer = makeImpulse(ctx, 2.2, 3);
  const verbOut = ctx.createGain();
  verbOut.gain.value = 0.45;
  verb.connect(verbOut);
  verbOut.connect(music);
  const song = new Song(ctx, TRACKS[id], music, verb, 0.05);
  song.scheduleUntil(seconds);
  const out = await ctx.startRendering();
  return [out.getChannelData(0), out.getChannelData(1)];
}

/** Every sound effect in a row with short gaps, as one reel. */
function renderSfxReel(): { chans: Float32Array[]; list: Record<string, { peakDb: number; rmsDb: number }> } {
  const d = new Dsp(SR);
  const ids = (Object.keys(SOUNDS) as SoundId[]).filter((i) => !i.endsWith('Loop'));
  const parts: Float32Array[] = [];
  const list: Record<string, { peakDb: number; rmsDb: number }> = {};
  let seed = 1;
  for (const id of ids) {
    const s = SOUNDS[id].gen(d, rng(seed++ * 7919));
    list[id] = stats([s]);
    parts.push(s, new Float32Array(Math.round(SR * 0.45)));
  }
  // Loops: two seconds each.
  for (const id of ['rumbleLoop', 'rattleLoop', 'whirLoop'] as SoundId[]) {
    const s = SOUNDS[id].gen(d, rng(seed++ * 7919));
    const two = new Float32Array(SR * 2);
    for (let i = 0; i < two.length; i++) two[i] = s[i % s.length] * 0.6;
    list[id] = stats([s]);
    parts.push(two, new Float32Array(Math.round(SR * 0.45)));
  }
  const total = parts.reduce((a, p) => a + p.length, 0);
  const out = new Float32Array(total);
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return { chans: [out, out], list };
}

export async function audioPreview(seconds = 45): Promise<Record<string, unknown>> {
  const report: Record<string, unknown> = {};
  for (const id of Object.keys(TRACKS)) {
    const t0 = performance.now();
    const chans = await renderSong(id, seconds);
    report[`music/${id}`] = { ...stats(chans), renderMs: Math.round(performance.now() - t0) };
    await upload(`music-${id}.wav`, chans);
  }
  const reel = renderSfxReel();
  await upload('sound-effects.wav', reel.chans);
  report.sfx = reel.list;
  return report;
}
