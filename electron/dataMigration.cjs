const fs = require('fs');
const path = require('path');

// One-time, copy-only migration of user data into the current userData folder
// (Tomatron) from the folders earlier versions of the app used. Safe to delete later.
//
// For each data file that is missing in the new folder, the FIRST old folder that
// has it is the source (a corrupt source is skipped, not replaced by an older
// one, so the app starts from defaults). Nothing in an old folder is modified or
// deleted, and a file that already exists in the new folder is never overwritten.
// sessions.corrupt.json, *.tmp and backup/marker files are not data and never copied.
// Every failure is swallowed: startup must never depend on this.

// Newest first: "Better Focus" (the previous name), the packaged "Pomodoro Timer",
// then the folders dev builds used before the first rename.
const LEGACY_FOLDERS = ['Better Focus', 'Pomodoro Timer', '@figma/my-make-file', 'Electron'];

// The files that are carried over, each with a check that its content is usable.
const DATA_FILES = {
  'settings.json': (data) => data !== null && typeof data === 'object' && !Array.isArray(data),
  'sessions.json': (data) => Array.isArray(data),
  'pets.json': () => true, // any valid JSON
};

function readValidFile(file, isValid) {
  const stat = fs.lstatSync(file); // lstat: a symlink is not followed
  if (!stat.isFile()) return null;
  const raw = fs.readFileSync(file);
  if (!isValid(JSON.parse(raw.toString('utf8')))) return null;
  return raw;
}

// appData: the folder holding all app folders (app.getPath('appData')).
// userData: the new folder. Returns { copied: [names], skipped: [names] } (for tests/logging).
function migrateLegacyData({ appData, userData, legacyFolders = LEGACY_FOLDERS }) {
  const result = { copied: [], skipped: [] };
  for (const [name, isValid] of Object.entries(DATA_FILES)) {
    try {
      const target = path.join(userData, name);
      if (fs.existsSync(target)) continue; // never overwrite

      const source = legacyFolders.map((folder) => path.join(appData, folder, name)).find((file) => fs.existsSync(file));
      if (!source) continue;

      let raw = null;
      try {
        raw = readValidFile(source, isValid);
      } catch {
        raw = null; // unreadable or not JSON
      }
      if (raw === null) { result.skipped.push(name); continue; } // corrupt: start from defaults

      fs.mkdirSync(userData, { recursive: true });
      const tmp = `${target}.migrating`;
      fs.writeFileSync(tmp, raw);
      if (fs.existsSync(target)) { fs.rmSync(tmp, { force: true }); continue; } // appeared meanwhile
      fs.renameSync(tmp, target);
      result.copied.push(name);
    } catch {
      result.skipped.push(name);
    }
  }
  return result;
}

module.exports = { migrateLegacyData, LEGACY_FOLDERS, DATA_FILES };
