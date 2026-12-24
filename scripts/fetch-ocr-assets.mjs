/**
 * Self-host the OCR engine (Tesseract.js) at build time.
 *
 * Why: tesseract.js normally loads its worker, WASM core and language data
 * from public CDNs at runtime. Like the Background Remover model, those
 * files are shipped same-origin under dist/assets/ocr/ so the tool keeps
 * working if a CDN is unreachable and no third party sees the visit.
 * The visitor's PDF itself is never uploaded either way.
 *
 * Shipped files (visitor downloads one core + the chosen language, once,
 * then browser-cached):
 *   worker.min.js                        ~109KB (tesseract.js 6.0.1)
 *   tesseract-core-simd-lstm.wasm.js     ~3.8MB (tesseract.js-core 6.1.2)
 *   tesseract-core-lstm.wasm.js          ~3.8MB (non-SIMD fallback)
 *   lang/eng.traineddata.gz              ~2.0MB (tessdata_fast 4.0.0)
 *   lang/urd.traineddata.gz              ~1.0MB (tessdata_fast 4.0.0)
 *
 * Set OCR_ASSETS_OPTIONAL=1 to warn instead of failing the build when the
 * language data cannot be reached (local offline builds). Production
 * builds fail closed so a broken OCR engine can never deploy unnoticed.
 */
import { copyFileSync, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = join(root, 'dist', 'assets', 'ocr');
const cacheDir = join(root, 'node_modules', '.cache', 'toolscresta-ocr-lang');
const LANG_BASE = 'https://tessdata.projectnaptha.com/4.0.0_fast/';
const LANGS = ['eng', 'urd'];
const COPIES = [
  ['node_modules/tesseract.js/dist/worker.min.js', 'worker.min.js'],
  ['node_modules/tesseract.js-core/tesseract-core-simd-lstm.wasm.js', 'tesseract-core-simd-lstm.wasm.js'],
  ['node_modules/tesseract.js-core/tesseract-core-lstm.wasm.js', 'tesseract-core-lstm.wasm.js'],
];

async function fetchLang(lang) {
  const name = `${lang}.traineddata.gz`;
  const cached = join(cacheDir, name);
  if (existsSync(cached) && statSync(cached).size > 100_000) return readFileSync(cached);
  let lastError;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const response = await fetch(LANG_BASE + name);
      if (!response.ok) throw new Error(`HTTP ${response.status} for ${name}`);
      const data = Buffer.from(await response.arrayBuffer());
      // gzip magic bytes; a truncated/HTML error page must never ship.
      if (data.length < 100_000 || data[0] !== 0x1f || data[1] !== 0x8b) {
        throw new Error(`${name} download did not look like gzip language data (${data.length} bytes)`);
      }
      mkdirSync(cacheDir, { recursive: true });
      writeFileSync(cached, data);
      return data;
    } catch (error) {
      lastError = error;
      if (attempt < 3) await new Promise((r) => setTimeout(r, attempt * 2000));
    }
  }
  throw lastError;
}

async function main() {
  if (!existsSync(join(root, 'dist'))) {
    throw new Error('dist/ does not exist; run vite build before fetch-ocr-assets.');
  }
  mkdirSync(join(outDir, 'lang'), { recursive: true });
  let total = 0;
  for (const [from, to] of COPIES) {
    const source = join(root, from);
    if (!existsSync(source)) throw new Error(`Missing ${from}; run bun install first.`);
    copyFileSync(source, join(outDir, to));
    total += statSync(source).size;
  }
  for (const lang of LANGS) {
    const data = await fetchLang(lang);
    writeFileSync(join(outDir, 'lang', `${lang}.traineddata.gz`), data);
    total += data.length;
  }
  console.log(
    `OCR engine self-hosted: ${(total / 1048576).toFixed(1)}MB -> dist/assets/ocr/ ` +
    `(Tesseract.js worker + LSTM core + eng/urd language data)`
  );
}

main().catch((error) => {
  if (process.env.OCR_ASSETS_OPTIONAL === '1') {
    console.warn(`WARNING: OCR assets not fetched (${error.message}). OCR tool will not load its engine in this build.`);
    process.exit(0);
  }
  console.error(`Failed to self-host OCR assets: ${error.message}`);
  console.error('Set OCR_ASSETS_OPTIONAL=1 to build without them (OCR tool engine will not load).');
  process.exit(1);
});
