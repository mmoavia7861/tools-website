/**
 * Self-host the Background Remover AI model at build time.
 *
 * Why: the @imgly/background-removal library normally downloads the ISNet
 * model + ONNX Runtime wasm from staticimgly.com at runtime. That third-party
 * CDN proved unreachable for some visitors (live check 2026-12-19: the AI
 * engine failed to load and silently fell back to Smart Vision), so the
 * model files are fetched here, during the build, and shipped same-origin
 * under dist/assets/bg-model/. The deploy workflow copies dist/assets
 * recursively, so no workflow change is needed, and the files inherit the
 * immutable /assets/* cache headers.
 *
 * Only the CPU runtime + quantized ISNet model are fetched (about 54MB
 * total, downloaded by the visitor once and then browser-cached):
 *   /models/isnet_quint8                              ~42MB
 *   /onnxruntime-web/ort-wasm-simd-threaded.wasm      ~11MB
 *   /onnxruntime-web/ort-wasm-simd-threaded.mjs       ~25KB
 *
 * Set BG_MODEL_OPTIONAL=1 to warn instead of failing the build when the
 * model CDN cannot be reached (local offline builds). Production builds
 * fail closed so a broken AI engine can never deploy unnoticed.
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const PACKAGE_VERSION = '1.7.0'; // pinned; matches @imgly/background-removal in package.json
const SOURCE_BASE = `https://staticimgly.com/@imgly/background-removal-data/${PACKAGE_VERSION}/dist/`;
const NEEDED_KEYS = [
  '/models/isnet_quint8',
  '/onnxruntime-web/ort-wasm-simd-threaded.wasm',
  '/onnxruntime-web/ort-wasm-simd-threaded.mjs',
];

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = join(root, 'dist', 'assets', 'bg-model');
const cacheDir = join(root, 'node_modules', '.cache', 'toolscresta-bg-model', PACKAGE_VERSION);

async function fetchWithRetry(url, attempts = 3) {
  let lastError;
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      const response = await fetch(url);
      if (!response.ok) throw new Error(`HTTP ${response.status} for ${url}`);
      return Buffer.from(await response.arrayBuffer());
    } catch (error) {
      lastError = error;
      if (attempt < attempts) await new Promise((r) => setTimeout(r, attempt * 2000));
    }
  }
  throw lastError;
}

async function fetchChunk(name) {
  const cached = join(cacheDir, name);
  if (existsSync(cached)) {
    const data = readFileSync(cached);
    if (createHash('sha256').update(data).digest('hex') === name) return data;
  }
  const data = await fetchWithRetry(new URL(name, SOURCE_BASE).toString());
  const hash = createHash('sha256').update(data).digest('hex');
  if (hash !== name) {
    throw new Error(`Chunk hash mismatch for ${name}: got ${hash}`);
  }
  mkdirSync(cacheDir, { recursive: true });
  writeFileSync(cached, data);
  return data;
}

async function main() {
  if (!existsSync(join(root, 'dist'))) {
    throw new Error('dist/ does not exist; run vite build before fetch-bg-model.');
  }
  const resources = JSON.parse((await fetchWithRetry(new URL('resources.json', SOURCE_BASE).toString())).toString('utf8'));

  const filtered = {};
  let totalBytes = 0;
  for (const key of NEEDED_KEYS) {
    if (!resources[key]) throw new Error(`Resource ${key} missing from upstream resources.json`);
    filtered[key] = resources[key];
    totalBytes += resources[key].size;
  }

  mkdirSync(outDir, { recursive: true });
  let chunkCount = 0;
  for (const key of NEEDED_KEYS) {
    for (const chunk of filtered[key].chunks) {
      const data = await fetchChunk(chunk.name);
      writeFileSync(join(outDir, chunk.name), data);
      chunkCount++;
    }
  }
  writeFileSync(join(outDir, 'resources.json'), JSON.stringify(filtered));
  console.log(
    `Background model self-hosted: ${chunkCount} chunks, ${(totalBytes / 1048576).toFixed(1)}MB ` +
      `-> dist/assets/bg-model/ (ISNet quantized + ONNX Runtime CPU wasm, @imgly data ${PACKAGE_VERSION})`
  );
}

main().catch((error) => {
  if (process.env.BG_MODEL_OPTIONAL === '1') {
    console.warn(`WARNING: background model not fetched (${error.message}). AI engine will fall back to Smart Vision in this build.`);
    process.exit(0);
  }
  console.error(`Failed to self-host background model: ${error.message}`);
  console.error('Set BG_MODEL_OPTIONAL=1 to build without it (AI engine will fall back to Smart Vision).');
  process.exit(1);
});
