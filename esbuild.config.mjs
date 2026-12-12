import * as esbuild from 'esbuild';
import * as fs from 'fs';
import * as path from 'path';

const watch = process.argv.includes('--watch');

fs.mkdirSync('dist', { recursive: true });
fs.copyFileSync(
  path.join('webview-ui', 'styles.css'),
  path.join('dist', 'styles.css')
);

const extensionCtx = await esbuild.context({
  entryPoints: ['src/extension.ts'],
  bundle: true,
  outfile: 'dist/extension.js',
  external: ['vscode'],
  format: 'cjs',
  platform: 'node',
  target: 'node18',
  sourcemap: true,
});

const workerCtx = await esbuild.context({
  entryPoints: ['src/workers/repoWorker.ts'],
  bundle: true,
  outfile: 'dist/repoWorker.js',
  format: 'cjs',
  platform: 'node',
  target: 'node18',
  sourcemap: true,
});

const webviewCtx = await esbuild.context({
  entryPoints: ['webview-ui/main.ts'],
  bundle: true,
  outfile: 'dist/webview.js',
  format: 'iife',
  platform: 'browser',
  target: 'es2022',
  sourcemap: true,
});

if (watch) {
  await Promise.all([extensionCtx.watch(), workerCtx.watch(), webviewCtx.watch()]);
  console.log('Watching Studio Companion...');
} else {
  await Promise.all([extensionCtx.rebuild(), workerCtx.rebuild(), webviewCtx.rebuild()]);
  await Promise.all([extensionCtx.dispose(), workerCtx.dispose(), webviewCtx.dispose()]);
  console.log('Build complete.');
}
