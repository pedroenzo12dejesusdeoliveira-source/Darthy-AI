import { mkdir, readdir, copyFile } from 'node:fs/promises';
import path from 'node:path';

const source = path.resolve('node_modules/@huggingface/transformers/dist');
const destination = path.resolve('public/vendor/transformers');
await mkdir(destination, { recursive: true });
const entries = await readdir(source, { withFileTypes: true });
const runtimeFiles = entries.filter((entry) => entry.isFile() && /\.(?:js|mjs|wasm)$/.test(entry.name));
if (!runtimeFiles.some((entry) => entry.name === 'transformers.web.min.js')) {
  throw new Error('Transformers.js browser runtime not found in the installed package.');
}
for (const entry of runtimeFiles) {
  await copyFile(path.join(source, entry.name), path.join(destination, entry.name));
}
console.log('Transformers.js browser runtime copied to public/vendor/transformers.');
