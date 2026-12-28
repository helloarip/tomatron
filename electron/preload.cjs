const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  updateTimer: (timeLeft, sessionType) => ipcRenderer.send('timer-update', { timeLeft, sessionType }),
  // Completed focus sessions: { endedAt, minutes, goalReached }.
  logSession: (entry) => ipcRenderer.send('log-session', entry),
  getSessions: () => ipcRenderer.invoke('get-sessions'),
  clearSessions: () => ipcRenderer.invoke('clear-sessions'),
  notifySessionComplete: (title, body) => ipcRenderer.send('notify-session-complete', { title, body }),

  getSettings: () => ipcRenderer.invoke('settings:get'),
  updateSettings: (partial) => ipcRenderer.invoke('settings:update', partial),
  // Returns an unsubscribe function.
  onSettingsChanged: (callback) => {
    const listener = (_event, settings) => callback(settings);
    ipcRenderer.on('settings:changed', listener);
    return () => ipcRenderer.removeListener('settings:changed', listener);
  },
  hideWindow: () => ipcRenderer.send('window:hide'),
  minimizeWindow: () => ipcRenderer.send('window:minimize'),
  // ⌘, from the app menu. Returns an unsubscribe function.
  onToggleMenu: (callback) => {
    const listener = () => callback();
    ipcRenderer.on('menu:toggle', listener);
    return () => ipcRenderer.removeListener('menu:toggle', listener);
  },
});
