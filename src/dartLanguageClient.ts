import * as vscode from 'vscode';
import { MonacoLanguageClient } from 'monaco-languageclient';
import {
  AbstractMessageReader,
  AbstractMessageWriter,
  type DataCallback,
  type Disposable,
  type Message,
  type MessageWriter,
} from 'vscode-languageclient/browser';
import { getDartPadBridge } from './dartpadBridge';

class DartPadMessageReader extends AbstractMessageReader {
  private callback: DataCallback | undefined;
  private readonly workerUriPrefix: string;

  constructor(workspaceFolder: string) {
    super();
    this.workerUriPrefix = `file://${workspaceFolder}`;
  }

  setDispatcher(onMessage: (handler: (jsonStr: string) => void) => void): void {
    onMessage((jsonStr: string) => {
      if (!this.callback) return;
      try {
        const rewritten =
          this.workerUriPrefix !== 'file:///workspace'
            ? jsonStr.replaceAll(this.workerUriPrefix, 'file:///workspace')
            : jsonStr;
        const message = JSON.parse(rewritten) as Message;
        this.callback(message);
      } catch (err) {
        this.fireError(err);
      }
    });
  }

  listen(callback: DataCallback): Disposable {
    this.callback = callback;
    return {
      dispose: () => {
        this.callback = undefined;
      },
    };
  }
}

class DartPadMessageWriter extends AbstractMessageWriter implements MessageWriter {
  private readonly workerUriPrefix: string;
  private readonly sendLsp: (jsonStr: string) => void;

  constructor(workspaceFolder: string, sendLsp: (jsonStr: string) => void) {
    super();
    this.workerUriPrefix = `file://${workspaceFolder}`;
    this.sendLsp = sendLsp;
  }

  async write(msg: Message): Promise<void> {
    try {
      const jsonStr = JSON.stringify(msg);
      const rewritten =
        this.workerUriPrefix !== 'file:///workspace'
          ? jsonStr.replaceAll('file:///workspace', this.workerUriPrefix)
          : jsonStr;
      this.sendLsp(rewritten);
    } catch (err) {
      this.fireError(err, msg, undefined);
    }
  }

  end(): void {
    this.fireClose();
  }
}

export async function startDartLanguageClient(
  initialFiles: Record<string, string>
): Promise<MonacoLanguageClient> {
  const bridge = getDartPadBridge();
  await bridge.init('/flutter_sdk');
  await bridge.writeFiles(initialFiles);

  let incomingHandler: ((jsonStr: string) => void) | undefined;
  const workspaceFolder = await bridge.startLsp(jsonStr => {
    incomingHandler?.(jsonStr);
  });

  const reader = new DartPadMessageReader(workspaceFolder);
  reader.setDispatcher(handler => {
    incomingHandler = handler;
  });
  const writer = new DartPadMessageWriter(workspaceFolder, jsonStr =>
    bridge.sendLsp(jsonStr)
  );

  const client = new MonacoLanguageClient({
    name: 'Dart Language Client',
    clientOptions: {
      documentSelector: ['dart'],
      workspaceFolder: {
        index: 0,
        name: 'flutter_exam_app',
        uri: vscode.Uri.file('/workspace'),
      },
    },
    messageTransports: { reader, writer },
  });

  await client.start();
  return client;
}
