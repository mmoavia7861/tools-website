import test from 'node:test';
import assert from 'node:assert/strict';
import { blankCard, cardSize, draftFromPrompt, mergeCardDraft, sanitizeCardDraft, PALETTES, PROMPT_PLACEHOLDERS, PROMPT_CHIPS, CARD_MOODS, applyCardMood, styleDirection, CARD_DESIGNS } from './aiCard';

test('prompt placeholders carry no sample names or numbers, and dimensions are correct', () => {
  for (const kind of ['visiting', 'wedding', 'birthday'] as const) {
    assert.ok(PROMPT_PLACEHOLDERS[kind].length >= 8);
    assert.doesNotMatch(PROMPT_PLACEHOLDERS[kind], /Ahmed|Ayesha|Aisha|Sara|1234567|example\.com/i);
    const blank = blankCard(kind);
    assert.equal(blank.headline, '');
    assert.equal(blank.date, '');
    assert.equal(blank.venue, '');
    assert.equal(blank.rsvp, '');
    const draft = blankCard(kind);
    assert.equal(draft.kind, kind);
    assert.equal(draft.backgroundImageData, '');
    assert.match(draft.primary, /^#[\da-fA-F]{6}$/);
    assert.ok(cardSize(kind).width > 0);
    assert.ok(cardSize(kind).pdfWidth > 0);
  }
});
test('local template reads labelled visiting card details without claiming Gemini', () => {
  const draft = draftFromPrompt('visiting', 'Make a modern blue and white visiting card. Name: Aisha Khan. Title: Graphic Designer. Company: Creative Studio. Phone: +92 300 1234567. Email: aisha@example.com. Website: example.com.');
  assert.equal(draft.headline, 'Aisha Khan');
  assert.equal(draft.subheading, 'Graphic Designer');
  assert.equal(draft.organization, 'Creative Studio');
  assert.equal(draft.contact, '+92 300 1234567');
  assert.equal(draft.email, 'aisha@example.com');
});
test('local template extracts wedding and birthday names without inventing event facts', () => {
  const wedding = draftFromPrompt('wedding', 'Elegant floral wedding invitation for Ali and Ayesha. Date: 12 December 2027. Venue: Rose Garden Hall.');
  assert.equal(wedding.headline, 'Ali & Ayesha');
  assert.equal(wedding.date, '12 December 2027');
  assert.equal(wedding.venue, 'Rose Garden Hall');
  assert.equal(wedding.contact, '');
  const birthday = draftFromPrompt('birthday', "Colorful balloons for Sara's 10th birthday. Venue: Garden.");
  assert.equal(birthday.headline, 'Sara');
  assert.equal(birthday.date, '');
});
test('AI output rejects injected image source, invalid colors and unknown keys', () => {
  const ai = sanitizeCardDraft({ headline: 'Good', primary: 'url(javascript:alert(1))', accent: '#ABCDEF', imageData: '<svg>', backgroundImageData: 'data:image/svg+xml;base64,malicious', extra: 'evil', date: 123 }, 'wedding');
  assert.equal(ai.headline, 'Good');
  assert.equal(ai.accent, '#ABCDEF');
  assert.equal(ai.primary, blankCard('wedding').primary);
  assert.equal(ai.imageData, '');
  assert.equal(ai.backgroundImageData, '');
  assert.equal(ai.date, '');
  assert.equal((ai as any).extra, undefined);
});
test('palette list has valid colors', () => {
  for (const p of PALETTES) for (const c of [p.primary,p.accent,p.background]) assert.match(c,/^#[0-9A-Fa-f]{6}$/);
});

test('template merge never overwrites details the user typed', () => {
  const current = { ...blankCard('wedding'), headline: 'Fatima & Ahmed', venue: 'Lahore', imageData: 'data:image/png;base64,logo' };
  const suggested = draftFromPrompt('wedding', 'Elegant floral wedding invitation for Ali and Ayesha. Date: 12 December 2027. Venue: Rose Garden Hall. RSVP: +92 300 1234567.');
  const { draft, keptUserContent } = mergeCardDraft(current, suggested);
  assert.equal(keptUserContent, true);
  assert.equal(draft.headline, 'Fatima & Ahmed');
  assert.equal(draft.venue, 'Lahore');
  assert.equal(draft.imageData, 'data:image/png;base64,logo');
  assert.equal(draft.date, suggested.date); // empty field still gets filled
  assert.equal(draft.primary, current.primary); // custom design survives
  const fresh = mergeCardDraft(blankCard('wedding'), suggested);
  assert.equal(fresh.keptUserContent, false);
  assert.equal(fresh.draft.headline, suggested.headline);
  assert.equal(fresh.draft.primary, suggested.primary);
});

test('every card type has eighteen ready designs that apply without touching content', async () => {
  const { CARD_DESIGNS, applyCardDesign } = await import('./aiCard');
  for (const kind of ['visiting', 'wedding', 'birthday'] as const) {
    assert.equal(CARD_DESIGNS[kind].length, 18);
    const ids = new Set(CARD_DESIGNS[kind].map(d => d.id));
    assert.equal(ids.size, 18);
    const current = { ...blankCard(kind), headline: 'Keep Me' };
    const applied = applyCardDesign(current, CARD_DESIGNS[kind][5].id);
    assert.equal(applied.headline, 'Keep Me');
    assert.equal(applied.designId, CARD_DESIGNS[kind][5].id);
    assert.equal(applied.primary, CARD_DESIGNS[kind][5].primary);
  }
});

test('birthday age is parsed from prompts and never overwritten by a template', () => {
  assert.equal(draftFromPrompt('birthday', "Balloons for Sara's 10th birthday.").age, '10');
  assert.equal(draftFromPrompt('birthday', 'Birthday card for Ali, turning 7. Venue: Hall.').age, '7');
  const current = { ...blankCard('birthday'), headline: 'Ali', age: '7' };
  const { draft } = mergeCardDraft(current, draftFromPrompt('birthday', "Colorful birthday invitation for Sara's 10th birthday. Date: 5 January 2027. Venue: Family Garden."));
  assert.equal(draft.age, '7');
});

test('wedding and birthday cards export at WhatsApp size', () => {
  assert.deepEqual(
    { w: cardSize('wedding', 'whatsapp').width, h: cardSize('wedding', 'whatsapp').height },
    { w: 1080, h: 1920 }
  );
  assert.equal(cardSize('birthday', 'whatsapp').width, 1080);
  assert.equal(cardSize('visiting', 'whatsapp').width, 1050); // visiting stays print size
});

test('style chips add design words only, never sample names or details', () => {
  for (const kind of ['visiting', 'wedding', 'birthday'] as const) {
    assert.ok(PROMPT_CHIPS[kind].length >= 6);
    for (const chip of PROMPT_CHIPS[kind]) {
      assert.doesNotMatch(chip.label + ' ' + chip.text, /Ahmed|Ayesha|Aisha|Sara|Ali|1234567|example\.com|\d{4}/i);
      assert.ok(CARD_DESIGNS[kind].some(d => d.id === chip.designId), chip.designId);
      const draft = draftFromPrompt(kind, chip.text);
      assert.equal(draft.headline, '');
      assert.equal(draft.date, '');
      assert.equal(draft.venue, '');
    }
  }
});

test('mood presets and style direction reflect the chosen controls', () => {
  assert.ok(CARD_MOODS.length >= 6);
  const current = { ...blankCard('wedding'), headline: 'Keep Me' };
  const moody = applyCardMood(current, 'romantic');
  assert.equal(moody.headline, 'Keep Me');
  assert.equal(moody.style, 'floral');
  assert.equal(moody.font, 'serif');
  assert.match(styleDirection(moody), /floral layout, serif typography/);
  assert.match(styleDirection(moody), /Do not invent/);
});

test('merge can preserve a design the user picked before templating', () => {
  const current = { ...blankCard('birthday'), primary: '#111111', accent: '#222222', background: '#333333', style: 'confetti' as const };
  const suggested = draftFromPrompt('birthday', 'Elegant gold birthday. Date: 5 January 2027.');
  const { draft } = mergeCardDraft(current, suggested, { preserveDesign: true });
  assert.equal(draft.primary, '#111111');
  assert.equal(draft.style, 'confetti');
  assert.equal(draft.date, '5 January 2027');
});

test('prompt style words map to matching palette, layout and font', () => {
  const wedding = draftFromPrompt('wedding', 'Emerald garden botanical wedding, display typography.');
  assert.equal(wedding.style, 'botanical');
  assert.equal(wedding.font, 'display');
  assert.equal(wedding.primary, PALETTES[16].primary);
  const visiting = draftFromPrompt('visiting', 'Minimal corporate card, clean white space, sans typography.');
  assert.equal(visiting.style, 'minimal');
  assert.equal(visiting.font, 'sans');
});
