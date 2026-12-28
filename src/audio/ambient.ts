import rainUrl from "../assets/sounds/rain.ogg";
import lofiUrl from "../assets/sounds/lofi.ogg";
import synthwaveUrl from "../assets/sounds/synthwave.ogg";

// Ambient sound channels. This table is the one place that says which file a
// channel plays and how:
//   buffer  short loop, decoded once into an AudioBuffer (seamless loop)
//   stream  long track, streamed by an <audio> element and never fully decoded;
//           created when the channel is selected and released when it isn't
// All files are already normalized to the same loudness: no per-channel gain.
// Anything that fails (missing file, decode error, blocked playback) leaves
// that channel silent; nothing is thrown or shown.
export type AmbientChannel = 'rain' | 'lofi' | 'synthwave';
type Source = { url: string; type: 'buffer' | 'stream' };

const CHANNEL_SOURCES: Record<AmbientChannel, Source> = {
  rain: { url: rainUrl, type: 'buffer' },
  lofi: { url: lofiUrl, type: 'stream' },
  synthwave: { url: synthwaveUrl, type: 'stream' },
};

const CROSSFADE_MS = 300; // switching channels
const FADE_OUT_MS = 150; // turning the sound off

interface Voice {
  channel: AmbientChannel;
  gain: GainNode;
  release: () => void;
}

let context: AudioContext | null = null;
let master: GainNode | null = null;
let current: Voice | null = null;
let rainBuffer: Promise<AudioBuffer | null> | null = null;
let wanted: AmbientChannel | null = null;
let generation = 0;
let hooked = false;

function resume() {
  if (context && context.state !== 'running') context.resume().catch(() => {});
}

function ensureContext(): AudioContext | null {
  if (context) return context;
  try {
    context = new AudioContext();
    master = context.createGain();
    master.connect(context.destination);
    if (!hooked) {
      hooked = true;
      for (const type of ['pointerdown', 'keydown'] as const) {
        window.addEventListener(type, resume, { capture: true, passive: true });
      }
    }
  } catch {
    context = null;
    master = null;
  }
  return context;
}

let masterVolume = 0;
let duck = 1;

// Master gain = volume x duck. `rampMs` is roughly how long the move takes.
function applyMaster(rampMs: number) {
  if (!context || !master) return;
  master.gain.setTargetAtTime(Math.max(0, Math.min(1, masterVolume)) * duck, context.currentTime, rampMs / 4000);
}

function setMasterVolume(volume: number) {
  masterVolume = volume;
  applyMaster(15); // menu volume changes apply immediately, also while ducked
}

// Turn the ambient down to `factor` (1 = normal, 0.3 = ducked) over about
// `rampMs`, so short sounds on top of it are not buried. Works on whatever is
// playing now and on anything that starts later.
export function setAmbientDuck(factor: number, rampMs = 300) {
  duck = Math.max(0, Math.min(1, factor));
  applyMaster(rampMs);
}

function fade(gain: GainNode, to: number, ms: number) {
  if (!context) return;
  const now = context.currentTime;
  gain.gain.cancelScheduledValues(now);
  gain.gain.setValueAtTime(gain.gain.value, now);
  gain.gain.linearRampToValueAtTime(to, now + ms / 1000);
}

function loadRain(ctx: AudioContext): Promise<AudioBuffer | null> {
  rainBuffer ??= new Promise<ArrayBuffer>((resolve, reject) => {
    // XHR rather than fetch: it also works for file:// URLs in the packaged app.
    const request = new XMLHttpRequest();
    request.open('GET', CHANNEL_SOURCES.rain.url);
    request.responseType = 'arraybuffer';
    request.onload = () => (request.response ? resolve(request.response) : reject(new Error('empty')));
    request.onerror = () => reject(new Error('load failed'));
    request.send();
  }).then((data) => ctx.decodeAudioData(data)).catch(() => null);
  return rainBuffer;
}

async function startVoice(channel: AmbientChannel, ms: number, token: number): Promise<Voice | null> {
  const ctx = ensureContext();
  if (!ctx || !master) return null;
  resume();
  const gain = ctx.createGain();
  gain.gain.value = 0;
  gain.connect(master);
  const { type, url } = CHANNEL_SOURCES[channel];
  let release: () => void;

  if (type === 'buffer') {
    const buffer = await loadRain(ctx);
    if (!buffer || token !== generation) { gain.disconnect(); return null; }
    const node = ctx.createBufferSource();
    node.buffer = buffer;
    node.loop = true;
    node.connect(gain);
    node.start();
    release = () => { try { node.stop(); } catch { /* already stopped */ } node.disconnect(); gain.disconnect(); };
  } else {
    const audio = new Audio();
    audio.loop = true;
    audio.preload = 'auto';
    audio.src = url;
    const node = ctx.createMediaElementSource(audio);
    node.connect(gain);
    release = () => {
      audio.onerror = null;
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
      node.disconnect();
      gain.disconnect();
    };
    const voice: Voice = { channel, gain, release };
    audio.onerror = () => { if (current === voice) current = null; release(); };
    try {
      await audio.play();
    } catch {
      release();
      return null;
    }
    if (token !== generation) { release(); return null; }
  }

  fade(gain, 1, ms);
  return { channel, gain, release };
}

function retire(voice: Voice, ms: number) {
  fade(voice.gain, 0, ms);
  window.setTimeout(voice.release, ms + 50);
}

// Make the speaker play `channel` at `volume` (0-1), or nothing when null. Safe
// to call on every render: it only acts when something changed.
export function setAmbient(channel: AmbientChannel | null, volume: number) {
  try {
    if (channel) ensureContext();
    setMasterVolume(volume);
    if (channel === wanted) return;
    wanted = channel;
    const token = ++generation;
    const old = current;
    current = null;
    if (old) retire(old, channel ? CROSSFADE_MS : FADE_OUT_MS);
    if (!channel) return;
    startVoice(channel, CROSSFADE_MS, token).then((voice) => {
      if (!voice) return;
      if (token !== generation) { voice.release(); return; }
      current = voice;
    }).catch(() => {});
  } catch {
    // never let audio break the app
  }
}
