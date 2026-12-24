import * as fs from 'node:fs';
import * as url from 'node:url';
import { defineConfig } from 'vite';
import { resolve as importMetaResolve } from 'import-meta-resolve';

const safeImportMetaUrlPlugin = {
  name: 'import.meta.url',
  setup({ onLoad }: { onLoad: (opts: { filter: RegExp; namespace: string }, cb: (args: { path: string }) => Promise<{ contents: string }>) => void }) {
    onLoad({ filter: /.*\.js$/, namespace: 'file' }, async (args) => {
      const code = fs.readFileSync(args.path, 'utf8');
      const assetImportMetaUrlRE =
        /\bnew\s+URL\s*\(\s*('[^']+'|"[^"]+"|`[^`]+`)\s*,\s*import\.meta\.url\s*(?:,\s*)?\)/g;
      let i = 0;
      let newCode = '';
      for (
        let match = assetImportMetaUrlRE.exec(code);
        match != null;
        match = assetImportMetaUrlRE.exec(code)
      ) {
        newCode += code.slice(i, match.index);
        const rawPath = match[1].slice(1, -1);
        const parentUrl = url.pathToFileURL(args.path).toString();
        let resolved: string;
        try {
          resolved = importMetaResolve(rawPath, parentUrl);
        } catch {
          resolved = importMetaResolve(`./${rawPath}`, parentUrl);
        }
        newCode += `new URL(${JSON.stringify(url.fileURLToPath(resolved))}, import.meta.url)`;
        i = assetImportMetaUrlRE.lastIndex;
      }
      newCode += code.slice(i);
      return { contents: newCode };
    });
  },
};

export default defineConfig({
  server: {
    port: 3003,
  },
  resolve: {
    dedupe: ['vscode'],
  },
  optimizeDeps: {
    esbuildOptions: {
      plugins: [safeImportMetaUrlPlugin],
    },
  },
  worker: {
    format: 'es',
  },
});
