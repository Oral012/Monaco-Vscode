# monaco-vscode-poc

Client-side Flutter Web IDE built with `monaco-languageclient`, `@codingame/monaco-vscode-api`, and DartPad's browser compiler and language server.

## Requirements

- Node.js 20+
- npm
- A local copy of `flutter_sdk/` (excluded from git because `flutter_web.js` is 123.78 MB)

## Setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Copy your `flutter_sdk` bundle into `public/flutter_sdk/` so `public/flutter_sdk/worker.js`, `worker.wasm`, `sdk.tar`, `dart_sdk.js`, and `flutter_web.js` are served from `/flutter_sdk/`. `public/dartpad_bridge.js` is already tracked in this repo.

3. Start the dev server:

   ```bash
   npm run dev
   ```

4. Open `http://localhost:3003` in Chrome or Brave. Give the Dart language server 5 to 10 seconds to finish starting, then click `Run` to compile and render the Flutter preview.

## Build for production

```bash
npm run build
npm run preview
```

`npm run preview` serves the built `dist/` bundle on `http://localhost:3003`.

## Project structure

```text
monaco-vscode-poc/
├── public/
│   ├── dartpad_bridge.js     # DartPad worker and sandbox JS bridge
│   └── flutter_sdk/          # Self-hosted Dart/Flutter web compiler assets (ignored in git)
├── src/
│   ├── main.ts               # Workbench setup, IndexedDB storage, lockdown listeners, toolbar
│   ├── dartLanguageClient.ts # Message reader/writer connecting MonacoLanguageClient to DartPad
│   ├── dartpadBridge.ts      # TypeScript interface for window.dartPadBridge
│   ├── style.css             # Split layout and hidden activity bar/panel styles
│   └── dart/                 # Dart TextMate grammar, language config, and widget snippets
├── index.html
└── vite.config.ts            # Worker ESM config and import.meta.url resolution fix
```
