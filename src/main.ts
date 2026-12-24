import './style.css';
import { getDartPadBridge } from './dartpadBridge';

const STARTER_PUBSPEC = `name: flutter_exam_app
environment:
  sdk: ^3.13.0
dependencies:
  flutter:
    sdk: flutter
`;

const STARTER_MAIN_DART = `import 'package:flutter/material.dart';

void main() => runApp(const MyApp());

class MyApp extends StatelessWidget {
  const MyApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      home: Scaffold(
        appBar: AppBar(title: const Text('Flutter Exam IDE')),
        body: const Center(
          child: Text('Flutter Web Preview Ready'),
        ),
      ),
    );
  }
}
`;

async function main() {
  const htmlContainer = document.getElementById('vscode-container')!;
  const statusEl = document.getElementById('preview-status');
  const previewHost = document.getElementById('preview-host')!;
  const consoleHost = document.getElementById('console-host')!;

  const btnRun = document.getElementById('btn-run') as HTMLButtonElement;
  const btnReload = document.getElementById('btn-reload') as HTMLButtonElement;
  const btnRestart = document.getElementById('btn-restart') as HTMLButtonElement;
  const btnStop = document.getElementById('btn-stop') as HTMLButtonElement;

  const appendLog = (text: string) => {
    const line = document.createElement('div');
    line.textContent = text;
    consoleHost.appendChild(line);
    consoleHost.scrollTop = consoleHost.scrollHeight;
  };

  try {
    if (statusEl) statusEl.textContent = 'Loading modules...';

    // Security (Exam Lockdown): block dragging files from outside the browser (OS)
    // BEFORE VS Code attaches any listeners. Internal Explorer drag-and-drop has no 'Files' type.
    const blockExternalFileDrop = (e: DragEvent) => {
      if (e.dataTransfer?.types && Array.from(e.dataTransfer.types).includes('Files')) {
        e.preventDefault();
        e.stopImmediatePropagation();
        e.dataTransfer.dropEffect = 'none';
      }
    };
    window.addEventListener('dragenter', blockExternalFileDrop, true);
    window.addEventListener('dragover', blockExternalFileDrop, true);
    window.addEventListener('drop', blockExternalFileDrop, true);
    document.addEventListener('dragenter', blockExternalFileDrop, true);
    document.addEventListener('dragover', blockExternalFileDrop, true);
    document.addEventListener('drop', blockExternalFileDrop, true);

    const vscode = await import('vscode');
    const { LogLevel } = await import('@codingame/monaco-vscode-api');
    const {
      defaultHtmlAugmentationInstructions,
      MonacoVscodeApiWrapper,
    } = await import('monaco-languageclient/vscodeApiWrapper');
    const { configureDefaultWorkerFactory } = await import(
      'monaco-languageclient/workerFactory'
    );
    const { default: getExplorerServiceOverride } = await import(
      '@codingame/monaco-vscode-explorer-service-override'
    );
    const {
      default: getFilesServiceOverride,
      IndexedDB,
      IndexedDBFileSystemProvider,
      createIndexedDBProviders,
      initFile,
      registerCustomProvider,
    } = await import('@codingame/monaco-vscode-files-service-override');
    const { BrowserFileUpload } = await import(
      '@codingame/monaco-vscode-api/vscode/vs/workbench/contrib/files/browser/fileImportExport'
    );
    BrowserFileUpload.prototype.upload = async () => {
      appendLog('[Security] External file upload is disabled in exam mode.');
    };
    const { default: getKeybindingsServiceOverride } = await import(
      '@codingame/monaco-vscode-keybindings-service-override'
    );
    const { default: getLifecycleServiceOverride } = await import(
      '@codingame/monaco-vscode-lifecycle-service-override'
    );
    const { default: dartLangConfigRaw } = await import(
      './dart/dart-language-configuration.json?raw'
    );
    const { default: dartGrammarRaw } = await import('./dart/dart.json?raw');
    const { default: dartSnippetsRaw } = await import(
      './dart/dart.code-snippets.json?raw'
    );
    const { startDartLanguageClient } = await import('./dartLanguageClient');

    if (statusEl) statusEl.textContent = 'Initializing VS Code API...';

    const workspaceRoot = vscode.Uri.file('/workspace');
    const pubspecUri = vscode.Uri.file('/workspace/pubspec.yaml');
    const mainUri = vscode.Uri.file('/workspace/lib/main.dart');

    await createIndexedDBProviders();
    const workspaceDb = await IndexedDB.create('flutter-exam-workspace-db', 1, [
      'files',
    ]);
    const workspaceIdbProvider = new IndexedDBFileSystemProvider(
      'file',
      workspaceDb,
      'files',
      true
    );
    registerCustomProvider('file', workspaceIdbProvider);

    try {
      await workspaceIdbProvider.mkdir(workspaceRoot);
    } catch {
      // directory already exists
    }
    try {
      await workspaceIdbProvider.mkdir(vscode.Uri.file('/workspace/lib'));
    } catch {
      // directory already exists
    }
    await initFile(pubspecUri, STARTER_PUBSPEC);
    await initFile(mainUri, STARTER_MAIN_DART);

    const apiWrapper = new MonacoVscodeApiWrapper({
      $type: 'extended',
      logLevel: LogLevel.Info,
      serviceOverrides: {
        ...getFilesServiceOverride(),
        ...getExplorerServiceOverride(),
        ...getKeybindingsServiceOverride(),
        ...getLifecycleServiceOverride(),
      },
      workspaceConfig: {
        workspaceProvider: {
          trusted: true,
          workspace: {
            folderUri: workspaceRoot,
          },
          async open() {
            return false;
          },
        },
      },
      viewsConfig: {
        $type: 'ViewsService',
        htmlContainer,
        htmlAugmentationInstructions: defaultHtmlAugmentationInstructions,
        viewsInitFunc: async () => {
          const { Parts, attachPart, isPartVisibile, onPartVisibilityChange } =
            await import('@codingame/monaco-vscode-views-service-override');
          const bindings = [
            [Parts.ACTIVITYBAR_PART, '#activityBar'],
            [Parts.SIDEBAR_PART, '#sidebar'],
            [Parts.EDITOR_PART, '#editors'],
            [Parts.PANEL_PART, '#panel'],
            [Parts.STATUSBAR_PART, '#statusBar'],
          ] as const;
          for (const [part, selector] of bindings) {
            const el = document.querySelector<HTMLElement>(selector);
            if (!el) continue;
            try {
              attachPart(part, el);
              if (!isPartVisibile(part)) el.style.display = 'none';
              onPartVisibilityChange(part, visible => {
                el.style.display = visible ? 'block' : 'none';
              });
            } catch {
              el.style.display = 'none';
            }
          }
        },
      },
      userConfiguration: {
        json: JSON.stringify({
          'workbench.colorTheme': 'Default Dark Modern',
          'workbench.activityBar.location': 'hidden',
          'editor.minimap.enabled': false,
          'editor.fontSize': 13,
          'editor.lightbulb.enabled': 'on',
          'files.autoSave': 'afterDelay',
          'files.autoSaveDelay': 400,
        }),
      },
      extensions: [
        {
          config: {
            name: 'dart-syntax',
            publisher: 'capstone',
            version: '1.0.0',
            engines: { vscode: '^1.80.0' },
            contributes: {
              languages: [
                {
                  id: 'dart',
                  extensions: ['.dart'],
                  aliases: ['Dart', 'dart'],
                  configuration: './dart-language-configuration.json',
                },
              ],
              grammars: [
                {
                  language: 'dart',
                  scopeName: 'source.dart',
                  path: './dart.json',
                },
              ],
              snippets: [
                {
                  language: 'dart',
                  path: './dart.code-snippets.json',
                },
              ],
            },
          },
          filesOrContents: new Map<string, string | URL>([
            ['/dart-language-configuration.json', dartLangConfigRaw],
            ['/dart.json', dartGrammarRaw],
            ['/dart.code-snippets.json', dartSnippetsRaw],
          ]),
        },
      ],
      monacoWorkerFactory: configureDefaultWorkerFactory,
    });

    await apiWrapper.start();
    await vscode.window.showTextDocument(mainUri);

    const collectWorkspaceFiles = async (): Promise<Record<string, string>> => {
      const files: Record<string, string> = {};
      const decoder = new TextDecoder();

      const walk = async (dirUri: typeof workspaceRoot, prefix: string) => {
        const entries = await vscode.workspace.fs.readDirectory(dirUri);
        for (const [name, type] of entries) {
          if (name.startsWith('.')) continue;
          const childUri = vscode.Uri.joinPath(dirUri, name);
          const rel = prefix ? `${prefix}/${name}` : name;
          if (type === vscode.FileType.Directory) {
            await walk(childUri, rel);
          } else if (name.endsWith('.dart') || name === 'pubspec.yaml') {
            const bytes = await vscode.workspace.fs.readFile(childUri);
            files[rel] = decoder.decode(bytes);
          }
        }
      };

      await walk(workspaceRoot, '');

      // Overlay unsaved editor buffers
      const rootPrefix = `${workspaceRoot.path}/`;
      for (const doc of vscode.workspace.textDocuments) {
        if (doc.uri.scheme === 'file' && doc.uri.path.startsWith(rootPrefix)) {
          const rel = doc.uri.path.slice(rootPrefix.length);
          if (rel.endsWith('.dart') || rel === 'pubspec.yaml') {
            files[rel] = doc.getText();
          }
        }
      }

      if (!files['pubspec.yaml']) {
        files['pubspec.yaml'] = STARTER_PUBSPEC;
      }
      return files;
    };

    let isBusy = false;
    let isRunning = false;
    let sandboxMounted = false;

    const syncButtons = () => {
      btnRun.disabled = isBusy;
      btnReload.disabled = isBusy || !isRunning;
      btnRestart.disabled = isBusy || !isRunning;
      btnStop.disabled = !isRunning && !sandboxMounted;
    };

    btnRun.addEventListener('click', async () => {
      if (isBusy) return;
      isBusy = true;
      syncButtons();
      try {
        const bridge = getDartPadBridge();
        if (statusEl) statusEl.textContent = 'Loading worker...';
        appendLog('[DartPad] Initializing worker...');
        await bridge.init('/flutter_sdk');

        const files = await collectWorkspaceFiles();

        if (isRunning) {
          if (statusEl) statusEl.textContent = 'Hot restarting...';
          await bridge.hotRestart(files);
          if (statusEl) statusEl.textContent = 'Running';
          appendLog('[DartPad] Hot restart complete.');
          return;
        }

        if (!sandboxMounted) {
          if (statusEl) statusEl.textContent = 'Mounting sandbox...';
          previewHost.style.background = '#ffffff';
          await bridge.mountSandbox(previewHost, (level, msg) => {
            appendLog(`[${level}] ${msg}`);
          });
          sandboxMounted = true;
        }

        if (statusEl) statusEl.textContent = 'Compiling...';
        appendLog('[DartPad] Compiling lib/main.dart...');
        await bridge.run(files, 'lib/main.dart');

        isRunning = true;
        if (statusEl) statusEl.textContent = 'Running';
        appendLog('[DartPad] Flutter app running.');
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        if (statusEl) statusEl.textContent = `Error: ${msg}`;
        appendLog(`[error] ${msg}`);
      } finally {
        isBusy = false;
        syncButtons();
      }
    });

    btnReload.addEventListener('click', async () => {
      if (isBusy || !isRunning) return;
      isBusy = true;
      syncButtons();
      try {
        const bridge = getDartPadBridge();
        if (statusEl) statusEl.textContent = 'Hot reloading...';
        const files = await collectWorkspaceFiles();
        await bridge.hotReload(files);
        if (statusEl) statusEl.textContent = 'Running (hot reloaded)';
        appendLog('[DartPad] Hot reload complete.');
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        if (statusEl) statusEl.textContent = `Hot reload error: ${msg}`;
        appendLog(`[error] ${msg}`);
      } finally {
        isBusy = false;
        syncButtons();
      }
    });

    btnRestart.addEventListener('click', async () => {
      if (isBusy || !isRunning) return;
      isBusy = true;
      syncButtons();
      try {
        const bridge = getDartPadBridge();
        if (statusEl) statusEl.textContent = 'Hot restarting...';
        const files = await collectWorkspaceFiles();
        await bridge.hotRestart(files);
        if (statusEl) statusEl.textContent = 'Running (hot restarted)';
        appendLog('[DartPad] Hot restart complete.');
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        if (statusEl) statusEl.textContent = `Hot restart error: ${msg}`;
        appendLog(`[error] ${msg}`);
      } finally {
        isBusy = false;
        syncButtons();
      }
    });

    btnStop.addEventListener('click', () => {
      previewHost.textContent = 'Click Run to compile & preview Flutter Web.';
      previewHost.style.background = '#1e1e1e';
      sandboxMounted = false;
      isRunning = false;
      if (statusEl) statusEl.textContent = 'Stopped';
      appendLog('[DartPad] Preview stopped.');
      syncButtons();
    });

    if (statusEl) statusEl.textContent = 'Ready (LSP loading...)';
    appendLog('[Ready] Click Run to compile Flutter Web.');
    syncButtons();

    collectWorkspaceFiles()
      .then(files => startDartLanguageClient(files))
      .then(() => {
        if (statusEl && statusEl.textContent === 'Ready (LSP loading...)') {
          statusEl.textContent = 'Dart LSP Ready';
        }
        appendLog('[LSP] MonacoLanguageClient connected to Dart Language Server.');

        const syncAllToWorker = async () => {
          try {
            const bridge = getDartPadBridge();
            if (!bridge.isReady()) return;
            await bridge.writeFiles(await collectWorkspaceFiles());
          } catch {
            // ignore sync errors while worker is busy
          }
        };
        vscode.workspace.onDidCreateFiles(() => {
          void syncAllToWorker();
        });
        vscode.workspace.onDidSaveTextDocument(() => {
          void syncAllToWorker();
        });
        vscode.workspace.onDidRenameFiles(() => {
          void syncAllToWorker();
        });
      })
      .catch(err => {
        appendLog(`[LSP error] ${err instanceof Error ? err.message : String(err)}`);
      });
  } catch (err) {
    console.error('Failed to start monaco-vscode-poc:', err);
    if (statusEl) statusEl.textContent = 'Startup Error';
    previewHost.style.alignItems = 'flex-start';
    previewHost.style.justifyContent = 'flex-start';
    previewHost.style.overflow = 'auto';
    previewHost.textContent = '';
    const pre = document.createElement('pre');
    pre.style.cssText =
      'padding:12px;margin:0;color:#f48771;white-space:pre-wrap;font-family:monospace;font-size:12px;';
    pre.textContent =
      err instanceof Error ? `${err.message}\n\n${err.stack ?? ''}` : String(err);
    previewHost.appendChild(pre);
  }
}

main();
