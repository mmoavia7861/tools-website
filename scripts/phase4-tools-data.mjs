/** Phase 4 tools (plan sections 3, 3C, 7.3-7.7): single source for
 * prerendered routes, copy, FAQs, AEO Quick answer/Key facts, related
 * links, breadcrumbs and llms entries. Every limit stated here is the
 * limit the tool actually enforces in src/utils or worker/phase4-ai.mjs.
 * AI Summarizer + Chat with PDF (7.1/7.2) already shipped in Phase 1;
 * this phase adds the remaining six tools. */
export const PHASE4_TOOLS = [
  {
    id: 'magic-eraser', name: 'Magic Eraser', category: 'AI Tools', flag: 'TOOL_MAGIC_ERASER_ENABLED',
    title: 'Magic Eraser Online Free — Remove Objects from Photos with AI | ToolsCresta',
    meta: 'Remove unwanted objects and people from photos free with AI. Brush over what to erase, download the cleaned photo. 3 free photos a day, no sign-up.',
    intro: 'Magic Eraser online free: paint over the person, wire, sign or clutter you want gone and AI fills that spot from the scene around it. Choose a photo up to 5 MB, brush the area with your finger or mouse, and press Erase — a before/after slider shows exactly what changed, and only the brushed area is replaced; the rest of your photo stays pixel-for-pixel the original. 3 free photos a day, no sign-up, no watermark.',
    quick: 'ToolsCresta Magic Eraser removes unwanted objects and people from a photo: brush over the area and AI rebuilds that spot from the surrounding scene, while everything outside your brush stays untouched. It is free for 3 photos a day with no sign-up or watermark. Your photo is sent for AI processing and is not stored.',
    steps: [
      'Select a JPG, PNG or WebP photo up to 5 MB (large photos are shrunk in your browser before sending).',
      'Brush over the object or person you want to remove; adjust the brush size and undo strokes if needed.',
      'Complete the quick verification and press Erase object.',
      'Compare before and after with the slider, then download the cleaned photo as JPG or PNG.'
    ],
    uses: [
      'Remove a stranger who walked into the background of a family photo.',
      'Clean wires, poles, signs and litter out of a travel or property photo.',
      'Tidy a product photo by erasing a price tag, hand or shadow edge.'
    ],
    detailsHeading: 'How the erase works, and where it struggles',
    details: [
      'The brushed area is sent with your photo to a Cloudflare Workers AI image model, which rebuilds the painted spot from the surrounding scene. ToolsCresta then pastes back only that brushed region onto your original photo, so faces, text and detail everywhere else are the original pixels — the AI cannot redraw the rest of your picture. Best results come from small-to-medium objects on a fairly even background: sky, grass, wall, road or water.',
      'Honest limits: 3 free photos a day per user, because the AI runs on a shared free daily quota that also powers the AI Card Maker — when that shared quota is finished for the day, the tool says so plainly and comes back tomorrow, never switching to a paid service. A large object covering most of the photo, a busy patterned background, or the main subject itself will give a weak fill; erase in smaller pieces and check the before/after slider before downloading.'
    ],
    faqs: [
      { q: 'How many photos can I erase for free each day?', a: '3 photos a day per user. The AI runs on a shared free daily quota, so on a very busy day the tool may pause until tomorrow — all other ToolsCresta tools stay free and unlimited.' },
      { q: 'Is my photo stored?', a: 'No. Your photo is sent only to run the AI erase and is not saved by ToolsCresta. A shrunk copy (under 512 pixels on the AI side) is used for processing; the download is built from your original photo.' },
      { q: 'What works best with Magic Eraser?', a: 'Small or medium objects on an even background — a person against sky, grass, a wall or a road. Brush a little beyond the object edge so the AI has clean background to copy from.' },
      { q: 'Will the rest of my photo change?', a: 'No. Only the area you brushed is replaced; everything outside it is your original photo, unchanged. Use the before/after slider to check before downloading.' },
      { q: 'Why did my erase look blurry or strange?', a: 'The AI invents the hidden background, so complex patterns, text and faces behind the object cannot be recovered exactly. Erase smaller areas at a time, or choose a photo where the background behind the object is simple.' }
    ],
    related: ['/background-remover/', '/ai-upscaler/', '/image-compressor/', '/image-resizer/'],
    limit: '3 free photos a day per user; one photo up to 5 MB and 2048 pixels; shared free AI quota may pause the tool until tomorrow.',
    privacy: 'Your photo is sent to Cloudflare Workers AI only to erase the brushed area and is not stored by ToolsCresta. 3 free photos a day; everything outside your brush stays the original photo.',
    facts: [['Price', 'Free'], ['Sign up', 'Not required'], ['Watermark', 'None'], ['Privacy', 'Photo sent for AI processing only, not stored'], ['Method', 'Brush a mask; AI rebuilds only that area, rest stays original pixels'], ['Limit', '3 photos a day per user, up to 5 MB and 2048 pixels']],
    comparison: 'Choose ToolsCresta Magic Eraser to remove a background object or person free, with the unbrushed photo kept pixel-identical. Choose Background Remover instead when you want the whole background cut out, or a full photo editor for large, complex retouching.'
  },
  {
    id: 'ai-upscaler', name: 'AI Image Upscaler', category: 'AI Tools', flag: 'TOOL_UPSCALER_ENABLED',
    title: 'AI Image Upscaler Online Free — Enhance Photo Quality 2x/4x | ToolsCresta',
    meta: 'Upscale and enhance images 2x or 4x free in your browser with a real Real-ESRGAN AI model. No upload, no sign-up, no watermark.',
    intro: 'AI image upscaler online free, running a real Real-ESRGAN super-resolution model inside your browser — not a plain resize and not an img2img redraw, so faces and detail stay yours, just larger and cleaner. Choose a photo up to 10 MB and 2048 pixels, pick 2x or 4x, and compare before/after at full zoom before downloading. The model (about 5 MB) downloads once on first use from Hugging Face, then stays cached; your photo itself never leaves your device.',
    quick: 'ToolsCresta AI Image Upscaler enlarges a photo 2x or 4x with a real Real-ESRGAN model running in your browser, adding genuine detail instead of stretching pixels. It is free, needs no sign-up, adds no watermark, and your photo is never uploaded — only the 5 MB model downloads once on first use.',
    steps: [
      'Select a JPG, PNG or WebP photo up to 10 MB and 2048 pixels on the longest side.',
      'Choose 2x for a safer, faster result or 4x for the largest output.',
      'Press Upscale image and watch the tile-by-tile progress; you can cancel at any time.',
      'Zoom into the before/after comparison to check real detail, then download PNG or JPG.'
    ],
    uses: [
      'Enlarge a small WhatsApp-compressed photo for printing or a bigger screen.',
      'Clean up an old, soft family photo before framing it.',
      'Make a small product or profile image sharp enough for a listing or banner.'
    ],
    detailsHeading: 'Real AI upscale, not a resize — and its honest limits',
    details: [
      'This tool runs the open Real-ESRGAN general x4 model (SRVGGNetCompact) as ONNX in your browser. The photo is processed in overlapping tiles so large images do not crash the tab, and 2x runs the same 4x model then scales the result down by half — the method Real-ESRGAN itself uses for smaller output scales. That is why detail genuinely improves instead of just getting bigger and blurrier, and why faces are enhanced rather than redrawn by a generative model.',
      'Honest limits: input up to 10 MB and 2048 pixels, and the output is capped at about 16 megapixels so a phone browser does not run out of memory. The first use downloads the model (about 5 MB from Hugging Face) plus the ONNX runtime (about 13 MB from this site), then both stay cached. Upscaling takes seconds on a computer and can take a minute or more on a phone — 2x is the safer choice there. AI cannot invent detail that was never captured: a heavily blurred or tiny face will look cleaner, not magically sharp.'
    ],
    faqs: [
      { q: 'Is this a real AI upscaler or just resizing?', a: 'Real AI. A Real-ESRGAN super-resolution model runs in your browser and reconstructs detail tile by tile. It is not a plain resize and not an img2img redraw, so people still look like themselves.' },
      { q: 'Is my photo uploaded?', a: 'No. The model runs on your device. On first use your browser downloads the model file (about 5 MB) from Hugging Face; your photo is never sent anywhere.' },
      { q: 'Should I choose 2x or 4x?', a: 'Choose 2x for most photos — faster, smaller file, fewer artifacts. Choose 4x when the photo is very small and you need a large print or banner, and check the zoomed comparison before downloading.' },
      { q: 'Why does the first upscale take longer?', a: 'The Real-ESRGAN model and its runtime download once (about 18 MB together) and are then cached by your browser. Later upscales start straight away.' },
      { q: 'What size photo can I upscale?', a: 'Up to 10 MB and 2048 pixels on the longest side, with output capped near 16 megapixels to protect phone memory. Resize a larger photo first with Image Resizer.' }
    ],
    related: ['/magic-eraser/', '/image-resizer/', '/image-compressor/', '/background-remover/'],
    limit: 'One photo up to 10 MB and 2048 pixels; output capped near 16 megapixels; first use downloads the 5 MB model, phone processing can take a minute or more.',
    privacy: 'Your photo is upscaled in your browser on your own device and is not uploaded. First use downloads the Real-ESRGAN model (about 5 MB) from Hugging Face, then it stays cached.',
    facts: [['Price', 'Free'], ['Sign up', 'Not required'], ['Watermark', 'None'], ['Privacy', 'Photo never leaves your device; model downloads once'], ['Model', 'Real-ESRGAN general x4 (ONNX) in your browser, tiled processing'], ['Limit', 'Up to 10 MB and 2048 pixels; 2x or 4x output']],
    comparison: 'Choose ToolsCresta AI Upscaler for a free, private 2x/4x enhancement with a real Real-ESRGAN model and no upload. Choose Image Resizer instead when you only need exact pixel dimensions, or a paid desktop enhancer for batch work on very large photos.'
  },
  {
    id: 'ai-paraphraser', name: 'AI Paraphraser', category: 'AI Tools', flag: 'TOOL_PARAPHRASER_ENABLED',
    title: 'AI Paraphraser Online Free — Rewrite Text Instantly | ToolsCresta',
    meta: 'Rewrite sentences and paragraphs free with AI in simple, formal, shorter or fluent styles. 10 free rewrites a day shared with Grammar Checker, no sign-up.',
    intro: 'AI paraphraser online free: paste a sentence or paragraph up to 2,000 characters, choose Simple, Formal, Shorter or Fluent, and get rewritten versions that keep your meaning in fresh words. Every version has its own copy button, and the tool works in English, Urdu and Roman Urdu. Paraphraser and Grammar Checker share 10 free uses a day, with no sign-up.',
    quick: 'ToolsCresta AI Paraphraser rewrites your text in simple, formal, shorter or fluent style while keeping the meaning, with copy-ready versions. It is free for 10 uses a day shared with the Grammar Checker, needs no sign-up, and your text is not stored.',
    steps: [
      'Paste or type your text — up to 2,000 characters, with a live count.',
      'Choose a style: Simple, Formal, Shorter or Fluent.',
      'Complete the quick verification and press Rewrite text.',
      'Compare the versions and copy the one that fits your assignment, email or essay.'
    ],
    uses: [
      'Say the same idea in clearer words for an assignment or essay.',
      'Make a casual message formal for an email to a teacher or employer.',
      'Shorten a long paragraph without losing its main point.'
    ],
    detailsHeading: 'Rewriting that keeps your meaning',
    details: [
      'The AI is instructed to preserve every fact, number and name in your text and only change the wording and sentence shape — Simple uses easy everyday words, Formal suits applications and office email, Shorter cuts filler, and Fluent smooths awkward phrasing. Always read the result before using it: a rewrite can occasionally shift a nuance, and the final words are your responsibility.',
      'Honest limits: 2,000 characters per rewrite and 10 free uses a day shared between this tool and the Grammar Checker, because both run on a shared free AI quota. When the daily free limit finishes, the tool says so plainly and returns tomorrow — it never switches to a paid service. This is a writing-improvement tool; it is not marketed for disguising copied work, and your text is not stored.'
    ],
    faqs: [
      { q: 'How many free rewrites do I get per day?', a: '10 free uses a day shared between AI Paraphraser and Grammar Checker. Each rewrite can be up to 2,000 characters.' },
      { q: 'Is my text stored?', a: 'No. Your text is sent only to produce the rewrite and is not saved by ToolsCresta. An identical repeat request may be answered from a short-lived cache so free quota is not spent twice.' },
      { q: 'Which languages work?', a: 'English works best; Urdu and Roman Urdu text is also rewritten in the same language and script you wrote in.' },
      { q: 'Will the meaning change?', a: 'The AI is told to keep facts, numbers and names exactly and change only wording. Read the result before using it, especially for assignments and applications.' },
      { q: 'What is the difference between the styles?', a: 'Simple uses easy words, Formal is polite and professional, Shorter makes it brief, and Fluent keeps the length but fixes awkward flow.' }
    ],
    related: ['/grammar-checker/', '/word-counter/', '/ai-summarizer/', '/text-to-speech/'],
    limit: 'Up to 2,000 characters per rewrite; 10 free uses a day shared with Grammar Checker.',
    privacy: 'Your text is sent to the AI service only to rewrite it and is not stored by ToolsCresta. 10 free uses a day shared with Grammar Checker.',
    facts: [['Price', 'Free'], ['Sign up', 'Not required'], ['Watermark', 'None'], ['Privacy', 'Text sent for rewriting only, not stored'], ['Styles', 'Simple, Formal, Shorter, Fluent — meaning preserved'], ['Limit', '2,000 characters; 10 uses/day shared with Grammar Checker']],
    comparison: 'Choose ToolsCresta AI Paraphraser for quick, meaning-preserving rewrites in four styles, free with no sign-up. Choose the Grammar Checker instead when your wording is fine and only mistakes need fixing, or AI Summarizer for long documents.'
  },
  {
    id: 'grammar-checker', name: 'Grammar Checker', category: 'AI Tools', flag: 'TOOL_GRAMMAR_CHECKER_ENABLED',
    title: 'Grammar Checker Online Free — Fix Grammar with Explanations | ToolsCresta',
    meta: 'Check and fix grammar free with AI: corrected text plus a plain explanation of every mistake. 10 free checks a day shared with AI Paraphraser, no sign-up.',
    intro: 'Grammar checker online free: paste up to 2,000 characters and get your text corrected, plus a clear list of each mistake and why it was wrong — so you learn the rule, not just the fix. It checks grammar, spelling and punctuation in English, and helps with Urdu and Roman Urdu writing too. Grammar Checker and AI Paraphraser share 10 free uses a day, with no sign-up.',
    quick: 'ToolsCresta Grammar Checker fixes grammar, spelling and punctuation and explains every correction in plain words, so students learn while they check. It is free for 10 uses a day shared with the AI Paraphraser, needs no sign-up, and your text is not stored.',
    steps: [
      'Paste or type your text — up to 2,000 characters, with a live count.',
      'Complete the quick verification and press Check grammar.',
      'Read the corrected text and copy it with one tap.',
      'Review the mistake list to see what changed and why, then apply the same rule next time.'
    ],
    uses: [
      'Clean up an assignment, essay or application before submitting it.',
      'Fix an email or message so it reads professionally.',
      'Learn common mistakes — articles, verb forms, prepositions — from your own sentences.'
    ],
    detailsHeading: 'Corrections you can learn from',
    details: [
      'Instead of silently returning fixed text, the checker lists each change with its reason in simple words, for example "he go → he goes: with he/she/it the verb takes s". Your meaning and tone are kept; only mistakes are corrected, and if the text is already correct the tool says so instead of inventing changes.',
      'Honest limits: 2,000 characters per check and 10 free uses a day shared with the AI Paraphraser, because both run on a shared free AI quota that pauses politely until tomorrow when finished — never a paid switch. AI checking is strong on everyday grammar but can miss subtle style issues or flag a correct unusual sentence, so read the corrections before submitting important work. Your text is not stored.'
    ],
    faqs: [
      { q: 'How many free grammar checks do I get per day?', a: '10 free uses a day shared between Grammar Checker and AI Paraphraser. Each check can be up to 2,000 characters.' },
      { q: 'Does it explain the mistakes?', a: 'Yes. Along with the corrected text you get a list of each mistake and a plain reason, so you can avoid repeating it.' },
      { q: 'Is my text stored?', a: 'No. Your text is sent only to check it and is not saved by ToolsCresta.' },
      { q: 'Which languages does it support?', a: 'English is checked most accurately. Urdu and Roman Urdu text is also corrected in the same script you wrote in.' },
      { q: 'What if my text has no mistakes?', a: 'The tool tells you it looks correct and returns your text unchanged, instead of making pointless edits.' }
    ],
    related: ['/ai-paraphraser/', '/word-counter/', '/ai-summarizer/', '/text-to-speech/'],
    limit: 'Up to 2,000 characters per check; 10 free uses a day shared with AI Paraphraser.',
    privacy: 'Your text is sent to the AI service only to check it and is not stored by ToolsCresta. 10 free uses a day shared with AI Paraphraser.',
    facts: [['Price', 'Free'], ['Sign up', 'Not required'], ['Watermark', 'None'], ['Privacy', 'Text sent for checking only, not stored'], ['Output', 'Corrected text plus each mistake explained'], ['Limit', '2,000 characters; 10 uses/day shared with AI Paraphraser']],
    comparison: 'Choose ToolsCresta Grammar Checker when you want corrections with reasons you can learn from, free and without sign-up. Choose AI Paraphraser instead when the grammar is fine but you want different wording or a more formal style.'
  },
  {
    id: 'audio-to-text', name: 'Audio to Text Converter', category: 'AI Tools', flag: 'TOOL_TRANSCRIBE_ENABLED',
    title: 'Audio to Text Converter Online Free — Transcribe Speech | ToolsCresta',
    meta: 'Transcribe audio and video to text free in your browser with Whisper AI. English and Urdu, timestamps and SRT subtitle download. No upload, no sign-up.',
    intro: 'Audio to text converter online free, powered by the Whisper speech model running inside your browser. Choose an MP3, WAV, M4A or video file up to 25 MB and 30 minutes, pick English, Urdu or auto-detect, and get editable text with timestamps you can copy or download as TXT or SRT subtitles. The Whisper model (about 40 MB) downloads once on first use from Hugging Face, then stays cached — your audio itself never leaves your device.',
    quick: 'ToolsCresta Audio to Text transcribes speech from audio or video files using the Whisper tiny model in your browser, with timestamps and SRT subtitle download. It is free, needs no sign-up, and your audio is never uploaded — only the model downloads once on first use.',
    steps: [
      'Select an audio or video file up to 25 MB and 30 minutes (MP3, WAV, M4A, MP4, WebM and more).',
      'Choose the language: English, Urdu or auto-detect.',
      'Press Transcribe and watch the model download (first use) and transcription progress; you can cancel.',
      'Edit the text if needed, then copy it or download TXT or SRT with timestamps.'
    ],
    uses: [
      'Turn a lecture or class recording into searchable notes.',
      'Get the text of a voice note or interview without typing it out.',
      'Make SRT subtitles for a video from its own soundtrack.'
    ],
    detailsHeading: 'Browser Whisper: private, free, and honestly slow',
    details: [
      'Transcription runs locally with Transformers.js and the Whisper tiny multilingual model. Your file is decoded to 16 kHz mono audio in the browser — for video files only the soundtrack is used — and processed in 30-second windows with real progress. Because nothing is uploaded, there is no per-day limit; the limit is your device: a 1-minute clip takes well under a minute on a computer, while a phone can take several times the audio length.',
      'Honest limits: files up to 25 MB and 30 minutes, and the first use downloads the model (about 40 MB from Hugging Face) plus its runtime, then caches both. Whisper tiny is accurate on clear English speech; Urdu works but with more mistakes, and noisy recordings, strong accents and overlapping speakers reduce accuracy — the result is editable for exactly that reason. No tool can promise 100% accurate transcription, and this one does not.'
    ],
    faqs: [
      { q: 'Is my audio uploaded to a server?', a: 'No. Whisper runs in your browser on your device. On first use the model downloads from Hugging Face (about 40 MB, then cached); your audio file is never sent anywhere.' },
      { q: 'Can I get subtitles (SRT)?', a: 'Yes. The result includes timestamps per segment, and you can download an .srt file ready for video editors and players, or plain TXT.' },
      { q: 'Does it support Urdu?', a: 'Yes, choose Urdu before transcribing. The small browser model makes more mistakes in Urdu than in English, so check and edit the result — it is fully editable.' },
      { q: 'Why does transcription take time?', a: 'Your device is doing the AI work a server would normally do, which keeps it free and private. Short, clear clips finish quickly; long files on a phone can take minutes. Keep the tab open and screen on.' },
      { q: 'What file size and length are supported?', a: 'Up to 25 MB and 30 minutes per file. Split longer recordings first, for example with Trim Video, then transcribe each part.' }
    ],
    related: ['/video-to-mp3/', '/text-to-speech/', '/trim-video/', '/word-counter/'],
    limit: 'One file up to 25 MB and 30 minutes; first use downloads the Whisper model (about 40 MB); long files are slow on phones.',
    privacy: 'Your audio is transcribed in your browser on your own device and is not uploaded. First use downloads the Whisper model (about 40 MB) from Hugging Face, then it stays cached.',
    facts: [['Price', 'Free'], ['Sign up', 'Not required'], ['Watermark', 'None'], ['Privacy', 'Audio never leaves your device; model downloads once'], ['Model', 'Whisper tiny (Transformers.js/ONNX) in your browser'], ['Limit', 'Up to 25 MB and 30 minutes; TXT and SRT download']],
    comparison: 'Choose ToolsCresta Audio to Text for free, private transcription with timestamps and SRT, especially for lectures and voice notes. Choose a paid transcription service instead for very long recordings, many speakers, or when you need the highest accuracy in Urdu.'
  },
  {
    id: 'translate-pdf', name: 'Translate PDF', category: 'AI Tools', flag: 'TOOL_TRANSLATE_PDF_ENABLED',
    title: 'Translate PDF Online Free — English to Urdu & More | ToolsCresta',
    meta: 'Translate PDF documents free with AI. English to Urdu, Arabic, Hindi, Spanish and more, download the translated text as PDF or TXT. 2 free PDFs a day.',
    intro: 'Translate PDF online free: select a PDF up to 10 pages, choose the target language — Urdu, English, Arabic, Hindi, Spanish, French, German or Chinese — and download the translated text as a clean new PDF or TXT file. The text is read in your browser, translated in sections by AI, and progress is shown page by page; if the free quota runs out mid-document, you still download the part that finished. 2 free PDFs a day, no sign-up.',
    quick: 'ToolsCresta Translate PDF translates a PDF of up to 10 pages into Urdu, English, Arabic, Hindi, Spanish and more languages with AI, and gives a clean translated PDF or TXT download. It is free for 2 PDFs a day with no sign-up, and your PDF file is not stored.',
    steps: [
      'Select a PDF up to 10 pages and 20,000 characters of text; its text is read in your browser.',
      'Choose the language to translate into, for example English to Urdu.',
      'Complete the quick verification and press Translate PDF; progress shows section by section.',
      'Read the translation, then download it as a clean PDF or TXT — even a partial result if quota ends.'
    ],
    uses: [
      'Read an English assignment, notice or manual in Urdu.',
      'Translate a document into English for an application or office use.',
      'Understand a foreign-language PDF without copying page by page into a translator.'
    ],
    detailsHeading: 'What this translator does — and the layout truth',
    details: [
      'The PDF text is extracted in your browser with pdf.js and sent in sections to the AI translator, which keeps headings, lists, numbers and names in order. The result is a clean, readable translated document you can download as PDF or TXT. If translation stops part-way because the shared free quota finished, the completed sections are still yours to download — your work is never thrown away.',
      'Honest limits: up to 10 pages and 20,000 characters per PDF, 2 free PDFs a day, because translation uses the most free AI quota of any ToolsCresta tool. The original layout — exact fonts, columns, tables and images — is not preserved; you get the translated text in a clean new document, and scanned PDFs need the OCR PDF tool first. For legal or official documents, have a human verify the translation before relying on it.'
    ],
    faqs: [
      { q: 'Will the layout stay the same?', a: 'No, and the page says so honestly: you receive the translated text in a clean new PDF/TXT with headings and order kept, but original fonts, columns, tables and images are not reproduced.' },
      { q: 'How many pages can I translate for free?', a: 'Up to 10 pages and 20,000 characters per PDF, and 2 free PDFs a day per user. Split a longer document and translate the parts you need most.' },
      { q: 'Is my PDF stored?', a: 'No. The PDF file stays on your device; only its extracted text is sent for translation, and ToolsCresta does not store it.' },
      { q: 'Which languages are supported?', a: 'Urdu, English, Arabic, Hindi, Spanish, French, German and Chinese, in either direction. English to Urdu and Urdu to English are the most used.' },
      { q: 'What if translation stops halfway?', a: 'You can still download the finished part as PDF or TXT. Nothing already translated is lost, and the rest can be done tomorrow when the free limit resets.' }
    ],
    related: ['/ai-summarizer/', '/chat-with-pdf/', '/ocr-pdf/', '/pdf-to-text/'],
    limit: 'Up to 10 pages and 20,000 characters per PDF; 2 free PDFs a day; original layout, tables and images are not preserved.',
    privacy: 'Your PDF file stays on your device; only its extracted text is sent for translation and is not stored by ToolsCresta. 2 free PDFs a day, up to 10 pages.',
    facts: [['Price', 'Free'], ['Sign up', 'Not required'], ['Watermark', 'None'], ['Privacy', 'PDF stays on device; text sent for translation, not stored'], ['Languages', 'Urdu, English, Arabic, Hindi, Spanish, French, German, Chinese'], ['Limit', '10 pages / 20,000 characters; 2 PDFs/day; clean new layout']],
    comparison: 'Choose ToolsCresta Translate PDF for a quick, free English–Urdu (and more) document translation with a downloadable result. Choose a professional translator instead for legal, medical or layout-critical documents where exact formatting and certified accuracy matter.'
  }
];

const routeOf = tool => '/' + tool.id + '/';
export const phase4Routes = PHASE4_TOOLS.map(tool => [
  routeOf(tool), tool.title, tool.meta, tool.quick, tool.title.split(' | ')[0],
]);
export const phase4RouteCopy = Object.fromEntries(PHASE4_TOOLS.map(tool => [routeOf(tool), {
  intro: tool.intro, steps: tool.steps, uses: tool.uses,
  detailsHeading: tool.detailsHeading, details: tool.details,
}]));
export const phase4Faqs = Object.fromEntries(PHASE4_TOOLS.map(tool => [routeOf(tool), tool.faqs]));
export const phase4Guidance = Object.fromEntries(PHASE4_TOOLS.map(tool => [routeOf(tool), [
  tool.steps[0] + ' ' + tool.steps[1],
  tool.limit,
]]));
export const phase4Related = Object.fromEntries(PHASE4_TOOLS.map(tool => [routeOf(tool), tool.related]));
export const phase4Aeo = Object.fromEntries(PHASE4_TOOLS.map(tool => [routeOf(tool), {
  applicationCategory: 'UtilityApplication',
  quickAnswer: tool.quick,
  facts: tool.facts,
}]));
export const phase4Comparison = Object.fromEntries(PHASE4_TOOLS.map(tool => [routeOf(tool), tool.comparison]));
export const phase4ToolOrder = PHASE4_TOOLS.map(tool => [routeOf(tool), tool.title.split(' | ')[0]]);
export const phase4LlmsLines = PHASE4_TOOLS.map(tool =>
  '- [' + tool.name + '](https://toolscresta.com/' + tool.id + '/): ' + tool.quick);
export const phase4Categories = Object.fromEntries(PHASE4_TOOLS.map(tool => [routeOf(tool), tool.category]));
export const phase4Privacy = Object.fromEntries(PHASE4_TOOLS.map(tool => [routeOf(tool), tool.privacy]));
export const phase4Names = Object.fromEntries(PHASE4_TOOLS.map(tool => [routeOf(tool), tool.name]));
