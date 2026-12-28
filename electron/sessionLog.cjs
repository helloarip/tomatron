const fs = require('fs');
const path = require('path');

// Local log of completed focus sessions: sessions.json in the userData folder,
// a JSON array of { endedAt (epoch ms), minutes, goalReached }, oldest first.
// Nothing here is sent anywhere. Every failure degrades to "no history" and
// never throws, so the log can never stop the app from starting or running.

const RETENTION_MS = 84 * 24 * 60 * 60 * 1000; // 12 weeks
const MAX_FUTURE_MS = 24 * 60 * 60 * 1000; // more than a day ahead is not a real end time

// Returns a clean { endedAt, minutes, goalReached } or null if `entry` is malformed.
function validateEntry(entry, now = Date.now()) {
  if (!entry || typeof entry !== 'object') return null;
  const { endedAt, minutes, goalReached } = entry;
  if (typeof endedAt !== 'number' || !Number.isFinite(endedAt) || endedAt <= 0 || endedAt > now + MAX_FUTURE_MS) return null;
  if (typeof minutes !== 'number' || !Number.isFinite(minutes) || minutes < 1 || minutes > 600) return null;
  if (typeof goalReached !== 'boolean') return null;
  return { endedAt, minutes, goalReached };
}

// Errors worth one retry (file busy or locked, e.g. by a backup or antivirus tool).
const RETRYABLE = new Set(['EBUSY', 'EPERM', 'EACCES', 'EAGAIN']);
const RETRY_DELAY_MS = 200;
const defaultSleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// `getDir` returns the folder to keep sessions.json in (read on every use, so it
// follows app.setPath). `clock` and `sleep` are injectable for tests.
function createSessionLog(getDir, clock = Date.now, sleep = defaultSleep) {
  const file = () => path.join(getDir(), 'sessions.json');
  let entries = null; // loaded lazily, on first use
  let clearing = null; // promise of a running clear(), if any
  let deferred = []; // entries logged while a clear() is waiting to retry

  // Read and validate the file. Malformed entries are skipped; a file that is
  // unreadable or not a JSON array is moved to sessions.corrupt.json.
  function load() {
    entries = [];
    let raw;
    try {
      raw = fs.readFileSync(file(), 'utf8');
    } catch (error) {
      if (error && error.code === 'ENOENT') return;
      quarantine();
      return;
    }
    try {
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) throw new Error('not an array');
      const now = clock();
      entries = parsed.map((entry) => validateEntry(entry, now)).filter(Boolean);
    } catch {
      quarantine();
    }
  }

  function quarantine() {
    entries = [];
    try {
      fs.renameSync(file(), path.join(getDir(), 'sessions.corrupt.json')); // overwrites an older one
    } catch {
      // nothing more we can do; start empty
    }
  }

  // Write to a temp file in the same folder, then rename over the real file.
  function save() {
    const target = file();
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(`${target}.tmp`, JSON.stringify(entries, null, 2));
    fs.renameSync(`${target}.tmp`, target);
  }

  // Drop entries older than the retention window.
  function prune() {
    const cutoff = clock() - RETENTION_MS;
    entries = entries.filter((entry) => entry.endedAt >= cutoff);
  }

  function append(entry) {
    try {
      const clean = validateEntry(entry, clock());
      if (!clean) return false;
      // A clear() is in flight (it may be waiting to retry): keep this entry for
      // right after it, so a delete and a log never interleave.
      if (clearing) { deferred.push(clean); return true; }
      if (entries === null) load();
      entries.push(clean);
      entries.sort((a, b) => a.endedAt - b.endedAt); // late events can arrive out of order
      prune();
      save();
      return true;
    } catch {
      return false;
    }
  }

  function list() {
    try {
      if (entries === null) load();
      return entries.map((entry) => ({ ...entry }));
    } catch {
      return [];
    }
  }

  // Write an empty list atomically (temp file + rename), like save().
  function writeEmpty() {
    const target = file();
    fs.mkdirSync(path.dirname(target), { recursive: true });
    try {
      fs.writeFileSync(`${target}.tmp`, '[]');
      fs.renameSync(`${target}.tmp`, target);
    } catch (error) {
      try { fs.rmSync(`${target}.tmp`, { force: true }); } catch { /* best effort */ }
      throw error;
    }
  }

  // Run `step`; if it fails because the file is busy/locked, wait and try once more.
  async function withRetry(step) {
    try {
      step();
    } catch (error) {
      if (!error || !RETRYABLE.has(error.code)) throw error;
      await sleep(RETRY_DELAY_MS);
      step();
    }
  }

  async function runClear() {
    try {
      await withRetry(writeEmpty);
      entries = []; // only after the file is really empty: a failed delete leaves memory as it was
      // The quarantined copy of a corrupt log is history too.
      await withRetry(() => fs.rmSync(path.join(getDir(), 'sessions.corrupt.json'), { force: true }));
      return { ok: true };
    } catch (error) {
      return { ok: false, error: String((error && error.message) || error) };
    }
  }

  // Delete all saved sessions. Never throws: resolves { ok: true } or { ok: false, error }.
  // A missing file or folder is success. Entries logged while it runs are kept.
  function clear() {
    if (clearing) return clearing;
    clearing = runClear().then((result) => {
      clearing = null;
      const waiting = deferred;
      deferred = [];
      for (const entry of waiting) append(entry);
      return result;
    });
    return clearing;
  }

  return { append, list, prune, clear, validateEntry };
}

module.exports = { createSessionLog, validateEntry, RETENTION_MS };
