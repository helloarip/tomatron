import clickUrl from "../assets/sounds/ui/click.ogg";
import tickUrl from "../assets/sounds/ui/tick.ogg";
import endUrl from "../assets/sounds/ui/end.ogg";

// UI sounds (click, countdown tick, end-of-session chime). The files are imported
// here and nowhere else, so swapping one later means changing one line. Web
// Audio (decoded AudioBuffers on one shared AudioContext, one short-lived source
// per play) lets sounds overlap with no delay and without cutting each other
// off. Every failure is swallowed: no sound is never a reason to break the app.

// Gain of each sound relative to the master volume.
const CLICK_GAIN = 0.6; // stays under ambient audio
const TICK_GAIN = 0.6;
const END_GAIN = 0.8;

let context: AudioContext | null = null;
const buffers: Record<'click' | 'tick' | 'end', AudioBuffer | null> = { click: null, tick: null, end: null };
let lastPlayed = -Infinity;
let source: () => { volume: number; muted: boolean } = () => ({ volume: 0, muted: false });

// Where to read the current volume from. Called at the moment of each click,
// never cached, so a volume change in the menu applies to the very next click.
export function setClickVolumeSource(read: () => { volume: number; muted: boolean }) {
  source = read;
}

function loadFile(url: string): Promise<ArrayBuffer> {
  // XHR rather than fetch: it also works for file:// URLs in the packaged app.
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open('GET', url);
    request.responseType = 'arraybuffer';
    request.onload = () => (request.response ? resolve(request.response) : reject(new Error('empty response')));
    request.onerror = () => reject(new Error('load failed'));
    request.send();
  });
}

function resume() {
  if (context && context.state !== 'running') context.resume().catch(() => {});
}

// Call once at app start: creates the AudioContext, decodes the file, and
// resumes the context on the first user interaction (autoplay policy).
export function initUiSfx() {
  if (context || typeof AudioContext === 'undefined') return;
  try {
    context = new AudioContext();
    const ctx = context;
    for (const type of ['pointerdown', 'keydown'] as const) {
      window.addEventListener(type, resume, { capture: true, passive: true });
    }
    const files = { click: clickUrl, tick: tickUrl, end: endUrl };
    for (const name of Object.keys(files) as (keyof typeof files)[]) {
      loadFile(files[name])
        .then((data) => ctx.decodeAudioData(data))
        .then((decoded) => { buffers[name] = decoded; })
        .catch(() => {}); // a sound that fails to load is simply silent
    }
  } catch {
    context = null;
  }
}

interface PlayOptions {
  /** Master volume to use instead of the current setting (a change being made right now). */
  volume?: number;
  /** Skip the sound if the previous click was less than this many ms ago (held arrow keys). */
  minGapMs?: number;
  /** Playback speed; 1.26 is about four semitones up. */
  rate?: number;
}

// One short-lived source per play, so sounds overlap and never cut each other off.
// Returns the sound's length in seconds (0 if nothing played).
function play(name: keyof typeof buffers, gain: number, options: PlayOptions): number {
  try {
    const ctx = context;
    const buffer = buffers[name];
    if (!ctx || !buffer) return 0;
    const current = source();
    const volume = options.volume ?? current.volume;
    if (current.muted || !(volume > 0)) return 0;
    resume();
    const gainNode = ctx.createGain();
    gainNode.gain.value = Math.min(1, volume) * gain;
    const node = ctx.createBufferSource();
    node.buffer = buffer;
    if (options.rate) node.playbackRate.value = options.rate;
    node.connect(gainNode).connect(ctx.destination);
    node.onended = () => { node.disconnect(); gainNode.disconnect(); };
    node.start();
    return buffer.duration / (options.rate || 1);
  } catch {
    return 0;
  }
}

export function playClick(options: PlayOptions = {}) {
  if (options.minGapMs) {
    const now = performance.now();
    if (now - lastPlayed < options.minGapMs) return;
    lastPlayed = now;
  } else {
    lastPlayed = performance.now();
  }
  play('click', CLICK_GAIN, options);
}

// Countdown tick (last seconds of a focus session).
export function playTick(options: Pick<PlayOptions, 'volume' | 'rate'> = {}) {
  play('tick', TICK_GAIN, options);
}

// End-of-session chime; returns how long it lasts in seconds (0 if silent).
export function playEnd(options: Pick<PlayOptions, 'volume'> = {}): number {
  return play('end', END_GAIN, options);
}
