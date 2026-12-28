  import { createRoot } from "react-dom/client";
  import App from "./app/App.tsx";
  import "./styles/index.css";
  import { preloadPetSprites } from "./app/petSprites";
  import { initUiSfx } from "./audio/uiSfx";

  // Load every pet GIF/PNG up front so state switches never show an empty frame.
  preloadPetSprites();
  // Decode the UI click sound up front so the first click has no delay.
  initUiSfx();

  // The Electron window is frameless and transparent around the device.
  if (window.electronAPI) {
    document.documentElement.classList.add("electron-device");
  }

  createRoot(document.getElementById("root")!).render(<App />);
