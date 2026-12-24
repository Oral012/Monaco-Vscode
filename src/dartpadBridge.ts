export interface DartPadBridge {
  isReady(): boolean;
  getWorkspaceFolder(): string;
  init(assetBase?: string): Promise<boolean>;
  writeFiles(files: Record<string, string>): Promise<boolean>;
  pubGet(): Promise<boolean>;
  mountSandbox(
    container: HTMLElement,
    onConsole?: (level: string, message: string) => void
  ): Promise<boolean>;
  run(files: Record<string, string>, entrypoint?: string): Promise<boolean>;
  hotReload(files?: Record<string, string>): Promise<boolean>;
  hotRestart(files?: Record<string, string>): Promise<boolean>;
  startLsp(onMessage: (jsonMessage: string) => void): Promise<string>;
  sendLsp(jsonMessage: string): void;
}

declare global {
  interface Window {
    dartPadBridge?: DartPadBridge;
  }
}

export function getDartPadBridge(): DartPadBridge {
  if (!window.dartPadBridge) {
    throw new Error(
      'dartpad_bridge.js is not loaded. Make sure public/dartpad_bridge.js exists.'
    );
  }
  return window.dartPadBridge;
}
