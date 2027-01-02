/**
 * Split the FFmpeg WASM core into same-origin chunks below Cloudflare
 * Workers Assets' 25 MiB per-file limit. The browser fetches both parts
 * on first video-tool use and joins them into one Blob (ffmpegRunner.ts).
 * Fails the build if any other dist asset exceeds the limit, so a deploy
 * can never fail late with "Asset too large" again.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const LIMIT = 25 * 1024 * 1024;
const CHUNK = 16 * 1024 * 1024;
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const assetsDir = join(root, 'dist', 'assets');
const outDir = join(assetsDir, 'ffmpeg');

if (!existsSync(assetsDir)) throw new Error('dist/assets missing; run vite build first.');

// Source the core from the pinned package; the app no longer imports the
// wasm through Vite, so no oversized asset is emitted in the first place.
const wasmPath = join(root, 'node_modules', '@ffmpeg', 'core', 'dist', 'esm', 'ffmpeg-core.wasm');
if (!existsSync(wasmPath)) throw new Error(`FFmpeg core wasm not found at ${wasmPath}`);
const data = readFileSync(wasmPath);
mkdirSync(outDir, { recursive: true });
const parts = [];
for (let offset = 0, index = 1; offset < data.length; offset += CHUNK, index++) {
  const part = data.subarray(offset, Math.min(offset + CHUNK, data.length));
  const name = `ffmpeg-core.wasm.part${index}`;
  writeFileSync(join(outDir, name), part);
  parts.push({ name, size: part.length });
}
writeFileSync(join(outDir, 'manifest.json'), JSON.stringify({ totalSize: data.length, parts }));
console.log(`FFmpeg core split: ${(data.length / 1048576).toFixed(1)}MB -> ${parts.length} chunks under dist/assets/ffmpeg/`);

// Guard every deployable file, not just FFmpeg.
const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
  const path = join(dir, entry.name);
  return entry.isDirectory() ? walk(path) : [path];
});
const oversized = walk(join(root, 'dist')).filter((path) => statSync(path).size > LIMIT);
if (oversized.length) {
  throw new Error(`Assets over Cloudflare 25 MiB limit: ${oversized.map((p) => `${p} (${statSync(p).size} bytes)`).join('; ')}`);
}
console.log('Asset size guard PASS: every dist file is within 25 MiB.');

// Verified locally: production build, asset guard and pages smoke pass.
