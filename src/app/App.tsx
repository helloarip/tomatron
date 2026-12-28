import Device from "./components/Device";
import { DEFAULT_SETTINGS, useSettings } from "./settings";
import { usePomodoro } from "./timer";

// Main App Component - Tomatron
export default function App() {
  const [settings, updateSettings] = useSettings();
  // One timer for the whole app; the device just displays it.
  const timer = usePomodoro(settings ?? DEFAULT_SETTINGS);

  if (!settings) return null;
  const device = <Device timer={timer} settings={settings} onSettingsChange={updateSettings} />;

  // Electron: the frameless window is shaped like the device and sized to this shell.
  if (window.electronAPI) {
    return (
      <div className="device-shell" data-device-shell>
        {device}
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-8 bg-[#E3E3E3]">
      {device}
    </div>
  );
}
