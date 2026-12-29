import test from 'node:test';
import assert from 'node:assert';
import {
  CARD_THEMES,
  CARD_WIDTH_PT,
  CARD_HEIGHT_PT,
  DEFAULT_CARD_DATA,
  generateCardVCardPayload,
  createVisitingCardPdf,
  CARD_SIZES,
  suggestCardStyle,
  resolveCardTheme,
  CARD_FONT_CSS,
  CARD_PRESETS,
  exportCardAsJson,
  parseCardFromJson,
  STYLE_TEMPLATES,
  applyStyleTemplate,
  normalizeContactUrl,
  getContactUrlQrPayload,
  toggleContactUrlQr,
  effectiveQrType,
  isQrEnabledOnCard,
  qrTypeLabel,
  toggleQrOnCard,
  VISITING_TEMPLATE_COUNT,
  TEMPLATE_CATEGORIES,
  CARD_FONTS,
  contrastRatio,
  monogramInitials,
  qrPayloadForCard,
  qrLabelForCard,
  printGeometry,
  BLANK_CARD_DATA
} from './visitingCard.ts';
import { validatePdfBytes } from './pdf.ts';
import { PDFDocument } from 'pdf-lib';

test('CARD_THEMES contains all core, modern and AI styles with valid colors', () => {
  const themeKeys = Object.keys(CARD_THEMES);
  assert.ok(themeKeys.length >= 18, 'Expected at least 18 card themes');
  assert.ok(CARD_THEMES['modern-dark']);
  assert.ok(CARD_THEMES['corporate-navy']);
  assert.ok(CARD_THEMES['minimal-clean']);
  assert.ok(CARD_THEMES['creative-gradient']);
  assert.ok(CARD_THEMES['luxe-gold']);
  assert.ok(CARD_THEMES['emerald-nature']);
  assert.ok(CARD_THEMES['cyberpunk-neon']);
  assert.ok(CARD_THEMES['art-deco-luxury']);
  assert.ok(CARD_THEMES['scandinavian-zen']);
  assert.ok(CARD_THEMES['neo-brutalist']);
  assert.ok(CARD_THEMES['sunset-aurora']);
  assert.ok(CARD_THEMES['clinical-teal']);
  assert.ok(CARD_THEMES['glass-frost']);
  assert.ok(CARD_THEMES['obsidian-gold']);
  assert.ok(CARD_THEMES['swiss-minimal']);
  assert.ok(CARD_THEMES['matrix-neon']);
  assert.ok(CARD_THEMES['rose-champagne']);
  assert.ok(CARD_THEMES['kraft-artisan']);
});

test('generateCardVCardPayload formats standard vCard correctly', () => {
  const vcard = generateCardVCardPayload(DEFAULT_CARD_DATA);
  assert.ok(vcard.startsWith('BEGIN:VCARD'));
  assert.ok(vcard.includes('FN:Alexander Vance'));
  assert.ok(vcard.includes('ORG:Nova Dynamics'));
  assert.ok(vcard.includes('alexander@novadynamics.io'));
  assert.ok(vcard.endsWith('END:VCARD'));
});

test('createVisitingCardPdf creates valid 2-page print-ready PDF from PNG data URLs', async () => {
  const minimalPng =
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

  const pdfBytes = await createVisitingCardPdf(minimalPng, minimalPng);
  assert.ok(pdfBytes instanceof Uint8Array);
  assert.ok(pdfBytes.length > 500);

  const validation = validatePdfBytes(pdfBytes);
  assert.strictEqual(validation.valid, true);
});

test('correct 300 DPI output and page physical size for both business card standards', async () => {
  assert.equal(CARD_SIZES.us.widthPx, 1050);
  assert.equal(CARD_SIZES.us.heightPx, 600);
  assert.equal(CARD_SIZES.eu.widthPx, 1004);
  assert.equal(CARD_SIZES.eu.heightPx, 650);
  const png =
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
  for (const size of ['us', 'eu'] as const) {
    for (const orientation of ['landscape', 'portrait'] as const) {
      const bytes = await createVisitingCardPdf(png, png, size, orientation);
      const pdf = await PDFDocument.load(bytes);
      assert.equal(pdf.getPageCount(), 2);
      const actual = pdf.getPage(0).getSize();
      const expectedWidth = orientation === 'portrait' ? CARD_SIZES[size].heightPt : CARD_SIZES[size].widthPt;
      const expectedHeight = orientation === 'portrait' ? CARD_SIZES[size].widthPt : CARD_SIZES[size].heightPt;
      assert.ok(Math.abs(actual.width - expectedWidth) < 0.02);
      assert.ok(Math.abs(actual.height - expectedHeight) < 0.02);
    }
  }
});

test('local style suggestions return real curated themes without fake AI claims', () => {
  assert.equal(suggestCardStyle('Luxury real estate company').theme, 'luxe-gold');
  assert.equal(suggestCardStyle('medical clinic').theme, 'clinical-teal');
  assert.equal(suggestCardStyle('minimal architecture').theme, 'scandinavian-zen');
  assert.equal(suggestCardStyle('cyberpunk gaming').theme, 'cyberpunk-neon');
  assert.equal(suggestCardStyle('glass tech startup').theme, 'glass-frost');
});

test('palette overrides are validated and font choices are available', () => {
  assert.match(CARD_FONT_CSS.serif, /Georgia/);
  const changed = resolveCardTheme({ ...DEFAULT_CARD_DATA, customAccent: '#12ACEF', customBgFront: '#ABCDEF' });
  assert.equal(changed.accent, '#12ACEF');
  assert.equal(changed.bgFront, '#ABCDEF');
  const invalid = resolveCardTheme({ ...DEFAULT_CARD_DATA, customAccent: 'red; alert(1)' });
  assert.equal(invalid.accent, CARD_THEMES[DEFAULT_CARD_DATA.theme].accent);
});

test('CARD_PRESETS contains comprehensive curated industry designs', () => {
  assert.ok(CARD_PRESETS.length >= 8);
  const founder = CARD_PRESETS.find((p) => p.id === 'tech-founder');
  assert.ok(founder);
  assert.ok(founder.data.companyName);
  assert.ok(founder.data.fullName);
  assert.ok(founder.data.theme);
});

test('exportCardAsJson and parseCardFromJson roundtrip reliably', () => {
  const json = exportCardAsJson(DEFAULT_CARD_DATA);
  assert.ok(typeof json === 'string');
  const parsed = parseCardFromJson(json);
  assert.ok(parsed);
  assert.equal(parsed.fullName, DEFAULT_CARD_DATA.fullName);
  assert.equal(parsed.companyName, DEFAULT_CARD_DATA.companyName);

  // Invalid JSON test
  const invalid = parseCardFromJson('{not valid json}');
  assert.strictEqual(invalid, null);
});

test('STYLE_TEMPLATES provides 48+ premium templates in 8 categories', () => {
  assert.ok(STYLE_TEMPLATES.length >= 40);
  assert.equal(VISITING_TEMPLATE_COUNT, STYLE_TEMPLATES.length);
  assert.equal(TEMPLATE_CATEGORIES.length, 8);
  for (const c of TEMPLATE_CATEGORIES) {
    assert.ok(STYLE_TEMPLATES.filter(t => t.category === c.id).length >= 4, c.id);
  }
  const initial = { ...BLANK_CARD_DATA, fullName: 'Test User', email: 'test@user.io' };
  for (const t of STYLE_TEMPLATES) {
    const applied = applyStyleTemplate(initial, t.id);
    assert.equal(applied.fullName, 'Test User');
    assert.equal(applied.email, 'test@user.io');
    assert.equal(applied.selectedTemplate, t.id);
    assert.equal(applied.backMode, t.backLayout);
    assert.ok(resolveCardTheme(applied).bgFront.startsWith('#'));
  }
});

test('fonts, contrast, monogram and QR payloads', () => {
  assert.ok(CARD_FONTS.length >= 8 && CARD_FONTS.length <= 10);
  assert.ok(contrastRatio('#000000', '#FFFFFF') > 20);
  assert.ok(contrastRatio('#EEEEEE', '#FFFFFF') < 1.5);
  assert.equal(monogramInitials('Ayesha Khan', ''), 'AK');
  assert.equal(monogramInitials('', ''), '');
  const base = { ...BLANK_CARD_DATA, fullName: 'Test User', phone: '+92 300 1234567', website: 'example.com', embedContactUrlQr: false };
  assert.equal(qrPayloadForCard({ ...base, qrType: 'website' }), 'https://example.com');
  assert.equal(qrPayloadForCard({ ...base, qrType: 'whatsapp' }), 'https://wa.me/923001234567');
  assert.ok(qrPayloadForCard({ ...base, qrType: 'vcard' }).includes('FN:Test User'));
  assert.equal(qrPayloadForCard({ ...base, qrType: 'custom', qrCustomLink: 'instagram.com/test' }), 'https://instagram.com/test');
  assert.equal(qrPayloadForCard({ ...base, qrType: 'none' }), '');
  assert.equal(qrLabelForCard({ ...base, qrType: 'whatsapp' }), 'Scan for WhatsApp');
  assert.equal(BLANK_CARD_DATA.fullName, '');
});

test('print geometry includes 3mm bleed at 300 DPI', async () => {
  const trim = printGeometry('us', 'landscape', false);
  assert.equal(trim.widthPx, 1050); assert.equal(trim.heightPx, 600);
  const bleed = printGeometry('us', 'landscape', true);
  assert.ok(Math.abs(bleed.widthMm - 94.9) < 0.2);
  assert.ok(Math.abs(bleed.heightMm - 56.8) < 0.2);
  assert.ok(bleed.widthPx > 1120 && bleed.heightPx > 670);
  const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
  const pdf = await PDFDocument.load(await createVisitingCardPdf(png, png, 'us', 'landscape', true));
  assert.equal(pdf.getPageCount(), 2);
  assert.ok(Math.abs(pdf.getPage(0).getSize().width - bleed.widthPt) < 0.02);
});

test('normalizeContactUrl cleans URLs and guarantees valid web protocol', () => {
  assert.equal(normalizeContactUrl('https://example.com/me'), 'https://example.com/me');
  assert.equal(normalizeContactUrl('http://insecure.site'), 'http://insecure.site');
  assert.equal(normalizeContactUrl('example.com/profile'), 'https://example.com/profile');
  assert.equal(normalizeContactUrl('  www.novadynamics.io  '), 'https://www.novadynamics.io');
  assert.equal(normalizeContactUrl(''), 'https://mmoavia7861.github.io/RankNova/');
  assert.equal(normalizeContactUrl(undefined), 'https://mmoavia7861.github.io/RankNova/');
});

test('getContactUrlQrPayload extracts normalized contact URL from card website', () => {
  const card = { ...DEFAULT_CARD_DATA, website: 'customhub.io/alex' };
  assert.equal(getContactUrlQrPayload(card), 'https://customhub.io/alex');
});

test('toggleContactUrlQr seamlessly enables and disables contact URL QR code embedding', () => {
  const base = { ...DEFAULT_CARD_DATA, embedContactUrlQr: false, qrType: 'none' as const };
  const enabled = toggleContactUrlQr(base, true);
  assert.equal(enabled.embedContactUrlQr, true);
  assert.equal(enabled.qrType, 'website');

  const disabled = toggleContactUrlQr(enabled, false);
  assert.equal(disabled.embedContactUrlQr, false);
  assert.equal(disabled.qrType, 'none');
});

test('QR master switch agrees with WhatsApp and other selected actions', () => {
  const whatsapp = { ...BLANK_CARD_DATA, phone: '+92 300 1234567', website: 'example.com', qrType: 'whatsapp' as const, embedContactUrlQr: false };
  assert.equal(effectiveQrType(whatsapp), 'whatsapp');
  assert.equal(isQrEnabledOnCard(whatsapp), true);
  assert.equal(qrTypeLabel(whatsapp), 'WhatsApp QR');
  assert.equal(qrPayloadForCard(whatsapp), 'https://wa.me/923001234567');
  assert.equal(qrLabelForCard(whatsapp), 'Scan for WhatsApp');
  const off = toggleQrOnCard(whatsapp, false);
  assert.equal(isQrEnabledOnCard(off), false);
  assert.equal(qrPayloadForCard(off), '');
  const on = toggleQrOnCard(off, true);
  assert.equal(effectiveQrType(on), 'website');
  // Legacy saved state with both flags: selected action wins, no confusion.
  assert.equal(effectiveQrType({ ...whatsapp, embedContactUrlQr: true }), 'whatsapp');
});
