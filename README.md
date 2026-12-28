# Tomatron

A retro handheld-style Pomodoro timer for macOS (Electron + React + Vite). It started as a Figma Make code bundle; the original design is available at https://www.figma.com/design/Hp690phSBbyx27IeQ5E2Zo/Pomodoro-Timer-Website.

## Download

Version 1.0.0, macOS 12 or later.

- Apple Silicon: https://github.com/helloarip/tomatron/releases/latest/download/Tomatron-arm64.dmg
- Intel: https://github.com/helloarip/tomatron/releases/latest/download/Tomatron-x64.dmg

## First open

Tomatron is not notarized by Apple yet. macOS may show "Tomatron is damaged and can't be opened" when you first launch it. The app is fine; macOS just blocks unsigned apps downloaded from the internet.

1. Drag Tomatron to Applications.
2. Run this once in Terminal:

```
xattr -cr /Applications/Tomatron.app
```

3. Open Tomatron normally.

Still blocked? Right-click the app > Open, or System Settings > Privacy & Security > Open Anyway.

## Credits

Third-party sounds are credited in [CREDITS.md](CREDITS.md).

## Running the code

Run `npm i` to install the dependencies.

Run `npm run dev` to start the development server.

Run `npm run electron:dev` to run the app in Electron, and `npm run electron:build` to build the Apple Silicon and Intel `.dmg` files into `release/`.
