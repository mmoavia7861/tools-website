/**
 * Build-time per-tool Open Graph images (1200x630 PNG).
 *
 * WhatsApp/Facebook previews need a real raster image per page; a single
 * generic image made every shared tool link look identical. Images are
 * generated during the build (free, no service) into public/assets/og/
 * because the repository is updated through an API that only accepts
 * UTF-8 text files, so PNG binaries cannot be committed directly.
 * Vite copies public/assets/og/*.png to dist/assets/og/, and the legacy
 * GitHub Pages publish step copies the whole dist/assets tree, so the
 * files land at https://toolscresta.com/assets/og/<tool>.png.
 * scripts/prepare-pages-seo.mjs only emits an og:image tag when the
 * generated file exists in dist, so a tag never points at a 404.
 *
 * Tool list is parsed from src/data/toolCatalog.ts (single source of
 * truth) so a new tool gets its OG image automatically.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createCanvas, GlobalFonts } from '@napi-rs/canvas';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = join(root, 'public', 'assets', 'og');
mkdirSync(outDir, { recursive: true });

// Brand font already shipped with the site (free, OFL).
for (const weight of [400, 600, 700]) {
  GlobalFonts.registerFromPath(
    join(root, 'node_modules', '@fontsource', 'poppins', 'files',
      `poppins-latin-${weight}-normal.woff2`),
    'Poppins'
  );
}

const catalog = readFileSync(join(root, 'src', 'data', 'toolCatalog.ts'), 'utf8');
const tools = [...catalog.matchAll(
  /\{\s*id:\s*'([a-z0-9-]+)',\s*title:\s*'([^']+)',\s*description:\s*'([^']+)',\s*path:\s*'([^']+)'[^}]*\}/g
)].map(([, id, title, description, path]) => ({ id, title, description, path }));
if (tools.length < 30) {
  throw new Error(`Parsed only ${tools.length} tools from toolCatalog.ts — refusing to generate a partial OG set.`);
}

// Solid category colours (no gradients): PDF blue, image teal,
// cards amber, QR/invitation plum, video slate.
const categoryOf = (id) => {
  if (id.includes('card') || id === 'invitation-maker') return ['Card & Invitation Maker', '#B45309'];
  if (id.startsWith('image-') || id === 'background-remover' || id === 'heic-to-jpg' || id === 'passport-photo-maker') return ['Image Tool', '#0F766E'];
  if (id === 'qr-code-generator') return ['QR Code Tool', '#7C3AED'];
  if (id === 'compress-video' || id === 'video-to-mp3' || id === 'trim-video' || id === 'resize-video' || id === 'video-to-gif') return ['Video Tool', '#334155'];
  if (['ai-summarizer','chat-with-pdf','magic-eraser','ai-upscaler','ai-paraphraser','grammar-checker','audio-to-text','translate-pdf'].includes(id)) return ['AI Tool', '#047857'];
  if (id === 'password-generator') return ['Security Tool', '#065F46'];
  if (id === 'word-counter' || id === 'text-to-speech') return ['Text Tool', '#9A3412'];
  if (id === 'calculators' || id.endsWith('-calculator') || id === 'unit-converter') return ['Calculator', '#1D4ED8'];
  return ['PDF Tool', '#2563EB'];
};

const wrap = (ctx, text, maxWidth) => {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines;
};

const draw = ({ title, description, category, accent }) => {
  const canvas = createCanvas(1200, 630);
  const ctx = canvas.getContext('2d');
  // Light clean background with a solid accent rail on the left.
  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(0, 0, 1200, 630);
  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, 28, 630);
  // Soft category disc, top right.
  ctx.globalAlpha = 0.12;
  ctx.beginPath();
  ctx.arc(1080, 90, 210, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  const x = 96;
  // Wordmark: blue rounded square + ToolsCresta.
  ctx.fillStyle = '#2563EB';
  ctx.beginPath();
  ctx.roundRect(x, 72, 54, 54, 14);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 34px Poppins';
  ctx.fillText('T', x + 16, 112);
  ctx.fillStyle = '#0F172A';
  ctx.font = '700 40px Poppins';
  ctx.fillText('Tools', x + 72, 114);
  const toolsWidth = ctx.measureText('Tools').width;
  ctx.fillStyle = '#2563EB';
  ctx.fillText('Cresta', x + 72 + toolsWidth, 114);

  // Category chip.
  ctx.font = '600 26px Poppins';
  const chipText = category.toUpperCase();
  const chipWidth = ctx.measureText(chipText).width + 44;
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.roundRect(x, 176, chipWidth, 50, 25);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(chipText, x + 22, 210);

  // Title, sized down until it fits in two lines.
  let size = 84;
  let lines = [];
  while (size > 44) {
    ctx.font = `700 ${size}px Poppins`;
    lines = wrap(ctx, title, 1000);
    if (lines.length <= 2) break;
    size -= 6;
  }
  ctx.fillStyle = '#0F172A';
  let y = 176 + 50 + (lines.length > 1 ? 34 : 58) + size * 0.82;
  for (const line of lines) {
    ctx.fillText(line, x, y);
    y += size * 1.12;
  }

  // Description, up to two lines.
  ctx.font = '400 31px Poppins';
  ctx.fillStyle = '#475569';
  const allDesc = wrap(ctx, description, 980);
  const descLines = allDesc.slice(0, lines.length > 1 ? 1 : 2);
  if (allDesc.length > descLines.length) descLines[descLines.length - 1] = descLines[descLines.length - 1].replace(/[.,]?$/, '…');
  y += 14;
  for (const line of descLines) {
    ctx.fillText(line, x, y);
    y += 46;
  }

  // Footer strip.
  ctx.fillStyle = '#0F172A';
  ctx.fillRect(28, 556, 1172, 74);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '600 30px Poppins';
  ctx.fillText('Free  •  No sign-up  •  No watermark', x, 604);
  ctx.font = '600 30px Poppins';
  const domain = 'toolscresta.com';
  ctx.fillText(domain, 1200 - 72 - ctx.measureText(domain).width, 604);
  return canvas.toBuffer('image/png');
};

for (const tool of tools) {
  const [category, accent] = categoryOf(tool.id);
  const png = draw({ title: tool.title, description: tool.description, category, accent });
  writeFileSync(join(outDir, `${tool.id}.png`), png);
}
// Homepage / blog default share image (also per-page, not the old generic JPG).
writeFileSync(join(outDir, 'home.png'), draw({
  title: 'Free Online Tools',
  description: `${tools.length} free tools for PDF, QR codes, images, video, cards and calculators — in your browser.`,
  category: 'PDF • QR • Image • Video • Cards • Calculators',
  accent: '#2563EB'
}));
writeFileSync(join(outDir, 'blog.png'), draw({
  title: 'ToolsCresta Guides',
  description: 'Practical guides for free online tools, with honest limits and real steps.',
  category: 'Guides & Tutorials',
  accent: '#0F766E'
}));
console.log(`Generated ${tools.length + 2} OG images (1200x630 PNG) in public/assets/og/`);
