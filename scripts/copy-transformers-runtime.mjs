import { mkdir, readdir, copyFile } from 'node:fs/promises';
import path from 'node:path';
import { build } from 'esbuild';

const destination = path.resolve('public/vendor/transformers');
await mkdir(destination, { recursive: true });

// Bundle Transformers.js and ONNX Runtime's JavaScript dependencies together.
// This prevents Android WebView from encountering unresolved bare imports such as
// "onnxruntime-common" when the model is initialized from a local APK.
await build({
  entryPoints: ['@huggingface/transformers'],
  bundle: true,
  platform: 'browser',
  format: 'esm',
  target: ['es2022'],
  outfile: path.join(destination, 'transformers.bundle.js'),
  logLevel: 'info',
  sourcemap: false
});

const ortDist = path.resolve('node_modules/onnxruntime-web/dist');
const entries = await readdir(ortDist, { withFileTypes: true });
const runtimeFiles = entries.filter((entry) => entry.isFile() && /\\.(?:wasm|mjs)$/.test(entry.name));
for (const entry of runtimeFiles) {
  await copyFile(path.join(ortDist, entry.name), path.join(destination, entry.name));
}
if (!runtimeFiles.some((entry) => entry.name.endsWith('.wasm'))) {
  throw new Error('ONNX Runtime WebAssembly assets were not found.');
}
console.log(`Bundled Transformers.js and copied ${runtimeFiles.length} ONNX Runtime assets.`);
