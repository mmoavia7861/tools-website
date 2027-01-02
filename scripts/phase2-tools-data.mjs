/** Phase 2 tools (plan sections 3B, 3C, 5.1-5.6): single source for
 * prerendered routes, copy, FAQs, AEO Quick answer/Key facts, related
 * links, breadcrumbs and llms entries. Every limit stated here is the
 * limit the tool actually enforces in src/utils. */
export const PHASE2_TOOLS = [
  {
    id: 'video-to-mp3', name: 'Video to MP3 Converter', category: 'Video Tools', flag: 'TOOL_VIDEO_TOOLS_ENABLED',
    title: 'Video to MP3 Converter Online Free — No Upload | ToolsCresta',
    meta: 'Extract MP3 audio from any video free in your browser at 128, 192 or 320 kbps. No upload, no sign-up, no watermark. Videos up to 200 MB.',
    intro: 'Convert video to MP3 online free, right in your browser. Select a video up to 200 MB, preview it, choose 128, 192 or 320 kbps audio quality, and download just the sound as an MP3 file — perfect for lectures, interviews and music you already own. The video is processed on your own device with FFmpeg.wasm, which downloads once (about 31 MB) only when you start converting, then stays cached. Nothing is uploaded and there is no watermark.',
    quick: 'ToolsCresta Video to MP3 Converter extracts the audio track from a video and saves it as MP3 at 128, 192 or 320 kbps. It is free, needs no sign-up, adds no watermark, and your video never leaves your device — conversion runs in your browser for videos up to 200 MB.',
    steps: [
      'Select or drag in one video file up to 200 MB (MP4, WebM, MOV, MKV, M4V or AVI) and preview it.',
      'Choose the MP3 quality: 128 kbps for voice, 192 kbps balanced, or 320 kbps for music.',
      'Press Convert to MP3 and watch the real progress; you can cancel at any time.',
      'Play the finished MP3 on the page, check its size, then download it.'
    ],
    uses: [
      'Save the audio of a lecture or class recording to listen on the go.',
      'Extract a voice note or interview soundtrack from a phone video.',
      'Turn your own video recordings into MP3 files for a music player.'
    ],
    detailsHeading: 'Which MP3 quality should you choose?',
    details: [
      '128 kbps is plenty for speech and keeps the file small — about 1 MB per minute. 192 kbps suits most music, and 320 kbps is the highest MP3 quality, about 2.4 MB per minute. Higher bitrate cannot add detail the original video audio never had, so a low-quality recording stays low-quality at 320 kbps.',
      'Honest limits: videos up to 200 MB are accepted because FFmpeg.wasm runs in your device memory; a long or high-resolution video can take minutes, especially on a phone, and the page warns you to keep the screen on. If the video has no audio track, the tool says so plainly instead of giving you a silent file. Only convert videos you have the right to use.'
    ],
    faqs: [
      { q: 'How do I convert a video to MP3 for free?', a: 'Select your video on this page, choose 128, 192 or 320 kbps, and press Convert to MP3. The audio is extracted in your browser and the MP3 downloads when it is ready. No sign-up and no watermark.' },
      { q: 'Is my video uploaded to a server?', a: 'No. FFmpeg.wasm converts the video in your browser on your own device. The only download is the converter itself (about 31 MB, first use only, then cached).' },
      { q: 'What is the maximum video size?', a: '200 MB per video. Conversion uses your device memory, so very large files are refused with a clear message instead of crashing the tab — trim the video first if it is bigger.' },
      { q: 'Why is conversion slow on my phone?', a: 'Your phone is doing the same encoding work a server would. Short clips finish quickly; long or 4K videos can take minutes. Keep the screen on and the tab open until the MP3 is ready, or use a computer for big files.' },
      { q: 'What if my video has no sound?', a: 'The tool detects the missing audio track and tells you, instead of downloading a silent MP3. Check the original video plays with sound first.' }
    ],
    related: ['/trim-video/', '/compress-video/', '/video-to-gif/', '/resize-video/'],
    limit: 'One video up to 200 MB; the FFmpeg.wasm converter (about 31 MB) downloads on first use, then is cached. Long videos take time on mobile.',
    privacy: 'Your video is converted in your browser on your own device and is not uploaded. One video up to 200 MB; first use downloads the FFmpeg.wasm converter (about 31 MB) from this site.',
    facts: [['Price', 'Free'], ['Sign up', 'Not required'], ['Watermark', 'None'], ['Privacy', 'Video never leaves your device — FFmpeg.wasm runs in your browser'], ['Output', 'MP3 at 128, 192 or 320 kbps'], ['Limit', 'One video up to 200 MB; converter downloads about 31 MB on first use']],
    comparison: 'Choose ToolsCresta to extract MP3 audio in your browser with no upload, no sign-up and no watermark, for videos up to 200 MB. Choose a desktop converter instead for batch jobs, files over 200 MB, or audio formats other than MP3.'
  },
  {
    id: 'trim-video', name: 'Trim Video', category: 'Video Tools', flag: 'TOOL_VIDEO_TOOLS_ENABLED',
    title: 'Trim Video Online Free — Cut Video, No Upload | ToolsCresta',
    meta: 'Trim and cut video online free in your browser: preview, set start and end times, fast stream-copy or frame-accurate mode. No upload, no watermark.',
    intro: 'Trim video online free, right in your browser. Select a video up to 200 MB, watch the preview, set the start and end times with sliders or exact time inputs, and download just the part you need as MP4. Fast trim copies the video stream without re-encoding, so it finishes in seconds; frame-accurate trim re-encodes for an exact cut point. Your video never leaves your device and there is no watermark.',
    quick: 'ToolsCresta Trim Video cuts a video to the start and end times you choose, free in your browser with a preview player, sliders and exact time inputs. No sign-up, no watermark, and your video is never uploaded. Videos up to 200 MB; fast trim finishes in seconds.',
    steps: [
      'Select or drag in one video file up to 200 MB and watch the preview.',
      'Drag the start and end sliders, or type exact times, to choose the clip.',
      'Pick Fast trim for speed or Frame-accurate trim for an exact cut.',
      'Press Trim video, watch the real progress, then play and download the clip.'
    ],
    uses: [
      'Cut the best moment out of a long recording to share on WhatsApp.',
      'Remove the shaky start and end of a phone video before posting it.',
      'Extract one topic from a long lecture recording.'
    ],
    detailsHeading: 'Fast trim vs frame-accurate trim',
    details: [
      'Fast trim copies the existing video and audio streams without re-encoding, so quality is identical and it finishes in seconds — but the cut lands on the nearest keyframe, which can be a second or two from the time you picked. Frame-accurate trim re-encodes the clip so it starts and ends exactly where you set, at the cost of more time, especially on a phone.',
      'Honest limits: one video up to 200 MB, processed in your browser memory with FFmpeg.wasm (about 31 MB download on first use, then cached). The output is MP4. Preview playback depends on your browser supporting the video codec; some MKV or AVI files convert fine but cannot preview.'
    ],
    faqs: [
      { q: 'How do I trim a video for free?', a: 'Select your video, set the start and end times with the sliders or time inputs while watching the preview, choose fast or frame-accurate trim, and download the MP4 clip. No sign-up and no watermark.' },
      { q: 'Is my video uploaded?', a: 'No. Trimming runs in your browser with FFmpeg.wasm on your own device. Only the converter itself downloads (about 31 MB, first use only).' },
      { q: 'Why does my fast-trimmed clip start a second early or late?', a: 'Fast trim cuts at the nearest keyframe to avoid re-encoding. Choose Frame-accurate trim when the exact frame matters; it re-encodes and takes longer. If fast copy is not possible for your video codec (for example VP8/VP9 WebM into MP4), the tool re-encodes automatically and tells you.' },
      { q: 'What is the maximum file size?', a: '200 MB per video, because processing uses your device memory. Trim a smaller copy first if your video is bigger, or use a desktop editor for very large files.' },
      { q: 'Will trimming reduce quality?', a: 'Fast trim keeps the original streams untouched, so quality is identical. Frame-accurate trim re-encodes at high quality, which looks the same for normal viewing.' }
    ],
    related: ['/video-to-mp3/', '/compress-video/', '/video-to-gif/', '/resize-video/'],
    limit: 'One video up to 200 MB, MP4 output; fast trim cuts at the nearest keyframe, frame-accurate trim re-encodes and takes longer.',
    privacy: 'Your video is trimmed in your browser on your own device and is not uploaded. One video up to 200 MB; first use downloads the FFmpeg.wasm converter (about 31 MB) from this site.',
    facts: [['Price', 'Free'], ['Sign up', 'Not required'], ['Watermark', 'None'], ['Privacy', 'Video never leaves your device — FFmpeg.wasm runs in your browser'], ['Modes', 'Fast stream-copy trim or frame-accurate re-encode'], ['Limit', 'One video up to 200 MB; MP4 output']],
    comparison: 'Choose ToolsCresta to trim a video in your browser with preview, sliders and no upload or watermark, up to 200 MB. Choose a desktop editor instead for multi-clip timelines, effects, or files over 200 MB.'
  },
  {
    id: 'resize-video', name: 'Resize Video', category: 'Video Tools', flag: 'TOOL_VIDEO_TOOLS_ENABLED',
    title: 'Resize Video Online Free — Change Resolution | ToolsCresta',
    meta: 'Resize video resolution online free in your browser: 1080p, 720p, 480p, 360p, 9:16 and 1:1 crop presets or custom size. No upload, no watermark.',
    intro: 'Resize video online free, right in your browser. Select a video up to 200 MB, preview it, and change its resolution to 1080p, 720p, 480p or 360p, crop it to vertical 9:16 for reels and shorts or square 1:1, or type a custom width and height with the aspect ratio locked. The resized MP4 is made on your own device with FFmpeg.wasm — no upload, no sign-up, no watermark.',
    quick: 'ToolsCresta Resize Video changes a video resolution to 1080p, 720p, 480p or 360p, crops to 9:16 or 1:1, or uses your custom size with aspect lock. It is free, needs no sign-up, adds no watermark, and your video never leaves your device. Videos up to 200 MB.',
    steps: [
      'Select or drag in one video file up to 200 MB and check its current resolution in the preview.',
      'Choose a preset (1080p, 720p, 480p, 360p, 9:16, 1:1) or type a custom width and height.',
      'Keep the aspect lock on to avoid stretching, then press Resize video.',
      'Watch the real progress, then play the result and download the MP4 with its new size shown.'
    ],
    uses: [
      'Shrink a 1080p video to 720p or 480p so it sends faster on WhatsApp.',
      'Crop a landscape video to vertical 9:16 for reels, shorts and status.',
      'Match an upload form or website player that demands an exact resolution.'
    ],
    detailsHeading: 'Presets, crop and custom sizes explained',
    details: [
      'Resolution presets scale the whole picture down (or up) keeping its shape: 720p means the long side becomes 1280 pixels, 480p means 854, and 360p means 640. The 9:16 and 1:1 presets crop the centre of the frame to that shape at 720x1280 or 720x720, which is what vertical platforms want — check the preview so nothing important sits at the edges.',
      'Honest limits: one video up to 200 MB, MP4 output, re-encoded in your browser with FFmpeg.wasm (about 31 MB download on first use, then cached), so a long video takes time on a phone. Enlarging a small video cannot invent detail; it only makes the file bigger. To shrink the file size without changing resolution, use the Video Compressor instead.'
    ],
    faqs: [
      { q: 'How do I resize a video to 720p or 480p?', a: 'Select your video, choose the 720p or 480p preset, and press Resize video. The long side becomes 1280 or 854 pixels with the shape preserved, and the MP4 downloads when ready.' },
      { q: 'How do I make a video vertical 9:16?', a: 'Choose the 9:16 crop preset. The centre of the frame is cropped to 720x1280 for reels, shorts and status. Check the preview first so faces and text are not cut off at the edges.' },
      { q: 'Is my video uploaded?', a: 'No. Resizing runs in your browser with FFmpeg.wasm on your own device; only the converter downloads (about 31 MB, first use only).' },
      { q: 'Can I set an exact custom width and height?', a: 'Yes. Type both numbers; with the aspect lock on, one side follows the other so the picture never stretches. Turn the lock off only when a form demands exact pixels.' },
      { q: 'Will resizing make the file smaller?', a: 'Usually yes when you scale down, and the real new size is shown before download. For the smallest file at the same resolution, use the Video Compressor.' }
    ],
    related: ['/compress-video/', '/trim-video/', '/video-to-mp3/', '/video-to-gif/'],
    limit: 'One video up to 200 MB, MP4 output; enlarging cannot add detail, and long videos take time to re-encode on mobile.',
    privacy: 'Your video is resized in your browser on your own device and is not uploaded. One video up to 200 MB; first use downloads the FFmpeg.wasm converter (about 31 MB) from this site.',
    facts: [['Price', 'Free'], ['Sign up', 'Not required'], ['Watermark', 'None'], ['Privacy', 'Video never leaves your device — FFmpeg.wasm runs in your browser'], ['Presets', '1080p, 720p, 480p, 360p, 9:16 crop, 1:1 crop, custom with aspect lock'], ['Limit', 'One video up to 200 MB; MP4 output']],
    comparison: 'Choose ToolsCresta to resize or crop a video in your browser with presets, custom size and no upload or watermark, up to 200 MB. Choose a desktop editor instead for batch resizing, reframing with tracking, or files over 200 MB.'
  },
  {
    id: 'video-to-gif', name: 'Video to GIF Maker', category: 'Video Tools', flag: 'TOOL_GIF_MAKER_ENABLED',
    title: 'Video to GIF Maker Online Free — No Watermark | ToolsCresta',
    meta: 'Turn a video clip into a GIF free in your browser: choose start and end, width and FPS, see the estimated size, download with no watermark.',
    intro: 'Make a GIF from video online free, right in your browser. Select a video up to 200 MB, pick a clip of up to 15 seconds with the preview player, choose the width (320, 480 or 640 pixels) and frame rate (10, 15 or 24 FPS), and download the animated GIF with no watermark. The estimated size is shown before you convert, and the finished GIF plays on the page with its real size. Nothing is uploaded.',
    quick: 'ToolsCresta Video to GIF Maker turns a clip of up to 15 seconds into an animated GIF at 320, 480 or 640 pixels wide and 10, 15 or 24 FPS. It is free, needs no sign-up, adds no watermark, and your video never leaves your device.',
    steps: [
      'Select or drag in one video file up to 200 MB and watch the preview.',
      'Set the start and end times — clips can be up to 15 seconds.',
      'Choose width and FPS, and check the estimated GIF size.',
      'Press Make GIF, watch the real progress, then download the GIF with its real size shown.'
    ],
    uses: [
      'Turn a funny or memorable video moment into a GIF for chat.',
      'Make a short product or app demo GIF for a website or README.',
      'Share a reaction clip on WhatsApp, Telegram or social media.'
    ],
    detailsHeading: 'Keeping your GIF small enough to share',
    details: [
      'GIF is an old format, so files grow fast: width, frame rate and clip length multiply together. A 5-second clip at 480 pixels and 15 FPS is usually a few megabytes; 640 pixels at 24 FPS for 15 seconds can pass 20 MB and chat apps may refuse it. The estimate on the page helps you pick settings before converting, and the real size is shown before download.',
      'Honest limits: clips up to 15 seconds from videos up to 200 MB, converted in your browser with FFmpeg.wasm (about 31 MB download on first use, then cached, shared with the other video tools). GIF has no sound and only 256 colours, so gradients can band — that is the format, not a fault.'
    ],
    faqs: [
      { q: 'How do I turn a video into a GIF for free?', a: 'Select your video, set start and end times for a clip up to 15 seconds, choose width and FPS, and press Make GIF. Download the animated GIF with no watermark and no sign-up.' },
      { q: 'How long can my GIF be?', a: 'Up to 15 seconds. Longer clips make GIF files too large to share, so trim a longer moment first with Trim Video, then make the GIF.' },
      { q: 'Why is my GIF file so large?', a: 'GIF stores every frame as a picture. Wider size, higher FPS and longer clips multiply the size. Drop to 320 or 480 pixels wide and 10 or 15 FPS for a much smaller file.' },
      { q: 'Is there a watermark?', a: 'No. The GIF is made in your browser and downloads clean, with no logo and no sign-up.' },
      { q: 'Is my video uploaded?', a: 'No. Conversion runs on your own device with FFmpeg.wasm; only the converter downloads (about 31 MB, first use only).' }
    ],
    related: ['/trim-video/', '/video-to-mp3/', '/compress-video/', '/resize-video/'],
    limit: 'Clips up to 15 seconds from videos up to 200 MB; GIF has no sound and large settings make very large files.',
    privacy: 'Your video is converted in your browser on your own device and is not uploaded. Clips up to 15 seconds; first use downloads the FFmpeg.wasm converter (about 31 MB) from this site.',
    facts: [['Price', 'Free'], ['Sign up', 'Not required'], ['Watermark', 'None'], ['Privacy', 'Video never leaves your device — FFmpeg.wasm runs in your browser'], ['Options', '320/480/640 px wide, 10/15/24 FPS, estimated size before converting'], ['Limit', 'Clip up to 15 seconds; video up to 200 MB']],
    comparison: 'Choose ToolsCresta to make a GIF in your browser with size estimate, preview and no watermark or upload. Choose a desktop tool instead for GIFs longer than 15 seconds or frame-by-frame editing.'
  },
  {
    id: 'passport-photo-maker', name: 'Passport Photo Maker', category: 'Image Tools', flag: 'TOOL_PASSPORT_PHOTO_ENABLED',
    title: 'Passport Photo Maker Online Free — All Sizes | ToolsCresta',
    meta: 'Make passport and ID photos free in your browser: Pakistan 35x45mm and 350x467px, US 2x2 inch, UK/EU and India sizes, 300 DPI print sheet. No upload.',
    intro: 'Make a passport photo online free, right in your browser. Select your photo, choose the size — Pakistan passport and CNIC 35x45 mm, Pakistan online upload 350x467 pixels, US visa 2x2 inch, UK/EU 35x45 mm, or India passport 2x2 inch — then drag and zoom so your head fits the guide overlay. Download a single 300 DPI JPG or a 4x6 inch print sheet with copies at true size. Your photo is never uploaded.',
    quick: 'ToolsCresta Passport Photo Maker crops your photo to Pakistan 35x45 mm (413x531 px), Pakistan online 350x467 px, US 2x2 inch (600x600 px), UK/EU 35x45 mm or India 2x2 inch, with a head guide, background colour and 4x6 print sheet. Free, no sign-up, and your photo never leaves your device.',
    steps: [
      'Select a clear front-facing photo (JPG, PNG or WebP, up to 25 MB).',
      'Choose your document size preset; the exact millimetres and pixels are shown.',
      'Drag the photo and use the zoom slider so your head fills the guide oval and your eyes sit on the eye line.',
      'Pick a background colour, then download the single JPG or the 4x6 inch print sheet.'
    ],
    uses: [
      'Pakistan passport, CNIC/NICOP and university card photos at 35x45 mm.',
      'US visa and India passport photos at 2x2 inch without a studio visit.',
      'A 4x6 print sheet of copies to print at home or a photo shop.'
    ],
    detailsHeading: 'Sizes, background and honest acceptance note',
    details: [
      'Pakistan passport and CNIC photos are 35x45 mm, which is 413x531 pixels at 300 DPI; the DGIP online portal asks for exactly 350x467 pixels, so that preset is separate. US visa and India passport photos are 2x2 inch (51x51 mm, 600x600 pixels at 300 DPI), and UK/EU photos are 35x45 mm. The print sheet is 4x6 inch at 300 DPI (1200x1800 pixels) with each copy at true physical size.',
      'Background colour fills transparent or empty areas — for a full background change, remove the background first with the Background Remover, save the transparent PNG, then use it here. Always check your authority\'s latest photo requirements: acceptance is decided by them, not by this tool, and no tool can guarantee it. Your face photo is private, so it is processed only in your browser and never uploaded.'
    ],
    faqs: [
      { q: 'What size is a Pakistan passport photo?', a: '35x45 mm printed, which is 413x531 pixels at 300 DPI. For the DGIP online portal upload, the file must be exactly 350x467 pixels — use the Pakistan online preset for that.' },
      { q: 'What size is a US visa or India passport photo?', a: '2x2 inch (51x51 mm), which is 600x600 pixels at 300 DPI. Choose the US visa or India passport preset and the output matches exactly.' },
      { q: 'Can I print the photos at home?', a: 'Yes. Download the 4x6 inch print sheet (1200x1800 pixels at 300 DPI) and print it at 100% scale, actual size, on photo paper. Each copy is at true physical size; measure the first print before cutting.' },
      { q: 'Is my photo uploaded?', a: 'No. Cropping and printing sheets are made in your browser on your own device. Your face photo is never sent anywhere.' },
      { q: 'Will my photo definitely be accepted?', a: 'No tool can promise that. This maker matches the published size and gives you a head guide, but the authority decides acceptance on expression, lighting, glasses and background too. Check their latest requirements before applying.' },
      { q: 'How do I change the background to white or blue?', a: 'The background colour here fills transparent areas. For a full change, first use the Background Remover to get a transparent PNG, then open that PNG here and pick white, light blue or light grey.' }
    ],
    related: ['/background-remover/', '/image-resizer/', '/image-compressor/', '/heic-to-jpg/'],
    limit: 'One photo up to 25 MB; background colour fills transparent areas only, and acceptance is always decided by the issuing authority.',
    privacy: 'Your photo is cropped in your browser on your own device and is not uploaded. One photo up to 25 MB, JPG, PNG or WebP.',
    facts: [['Price', 'Free'], ['Sign up', 'Not required'], ['Watermark', 'None'], ['Privacy', 'Photo never leaves your device'], ['Sizes', 'Pakistan 35x45 mm and 350x467 px, US 2x2 in, UK/EU 35x45 mm, India 2x2 in'], ['Output', 'Single JPG at 300 DPI plus 4x6 inch print sheet at true size']],
    comparison: 'Choose ToolsCresta to crop passport and ID photos to exact published sizes in your browser, with print sheet and no upload. Choose a photo studio instead when your authority requires a professionally taken photo or you need a guaranteed retake.'
  },
  {
    id: 'image-to-text', name: 'Image to Text Converter (OCR)', category: 'Image Tools', flag: 'TOOL_IMAGE_TO_TEXT_ENABLED',
    title: 'Image to Text Converter Online Free — OCR | ToolsCresta',
    meta: 'Extract text from images and screenshots free in your browser with Tesseract OCR. English and Urdu, editable result, copy or download TXT. No upload.',
    intro: 'Convert image to text online free, right in your browser. Select a screenshot, book page photo or board picture, choose English, Urdu or both, and Tesseract OCR reads the words into an editable text box you can copy or download as TXT. An optional grayscale and contrast boost helps faint photos. The OCR engine downloads once (about 6 MB) when you start, then stays cached — your image is never uploaded.',
    quick: 'ToolsCresta Image to Text Converter uses Tesseract OCR in your browser to extract English and Urdu text from images and screenshots. It is free, needs no sign-up, shows a confidence note, and your image never leaves your device.',
    steps: [
      'Select or drag in one image up to 25 MB (JPG, PNG or WebP) and check the preview.',
      'Choose English, Urdu, or English + Urdu to match the writing in the image.',
      'Optionally turn on the contrast boost for faint or shadowed photos.',
      'Press Extract text, watch the real progress, then edit, copy or download the TXT.'
    ],
    uses: [
      'Copy text out of a screenshot instead of retyping it.',
      'Turn a textbook page photo into editable study notes.',
      'Read Urdu or English text from a notice board photo.'
    ],
    detailsHeading: 'Getting accurate OCR, and its honest limits',
    details: [
      'OCR reads best from clear, straight, well-lit images where text is large and high-contrast. Screenshots are usually near-perfect; a tilted, blurry or shadowed photo will misread some words, which is why the result is editable and a low-confidence warning appears when the engine is unsure. Handwriting is not recognised.',
      'This tool reads one image. For a scanned PDF with several pages, use OCR PDF instead, which also builds a searchable PDF. The engine and language data (about 6 MB for English, more for Urdu) download from this site on first use and are then cached; your image itself is processed on your device and never uploaded.'
    ],
    faqs: [
      { q: 'How do I extract text from an image for free?', a: 'Select your image, choose the language, and press Extract text. Tesseract OCR reads it in your browser; then copy the text or download a TXT file. No sign-up.' },
      { q: 'Does it support Urdu text?', a: 'Yes. Choose Urdu, or English + Urdu for mixed pages. Urdu language data downloads on first use, and clear printed Urdu reads best; handwriting is not recognised.' },
      { q: 'Why is some text wrong?', a: 'OCR guesses letter shapes, so blur, tilt, shadows, small text and fancy fonts cause mistakes. Use a sharper, straighter, brighter image, try the contrast boost, and always proofread the editable result.' },
      { q: 'Is my image uploaded?', a: 'No. OCR runs in your browser on your own device. Only the OCR engine and language data download from this site on first use.' },
      { q: 'Can it read a scanned PDF?', a: 'Use the OCR PDF tool for PDFs — it reads every page and also gives a searchable PDF. This page is for single images and screenshots.' }
    ],
    related: ['/ocr-pdf/', '/pdf-to-text/', '/word-counter/', '/image-compressor/'],
    limit: 'One image up to 25 MB; accuracy depends on image quality, handwriting is not recognised, and the engine downloads about 6 MB on first use.',
    privacy: 'Your image is read in your browser on your own device and is not uploaded. One image up to 25 MB; first use downloads the OCR engine (about 6 MB) from this site.',
    facts: [['Price', 'Free'], ['Sign up', 'Not required'], ['Watermark', 'None'], ['Privacy', 'Image never leaves your device — Tesseract OCR runs in your browser'], ['Languages', 'English, Urdu, or English + Urdu'], ['Limit', 'One image up to 25 MB; handwriting not recognised']],
    comparison: 'Choose ToolsCresta to OCR a single image or screenshot in English or Urdu in your browser, with no upload. Choose OCR PDF instead for multi-page scanned documents, or a specialist service for handwriting.'
  },
  {
    id: 'pdf-to-markdown', name: 'PDF to Markdown Converter', category: 'PDF Tools', flag: 'TOOL_PDF_TO_MARKDOWN_ENABLED',
    title: 'PDF to Markdown Converter Online Free | ToolsCresta',
    meta: 'Convert PDF to clean Markdown free in your browser. Headings detected from font size, lists and paragraphs kept, preview plus raw .md download. No upload.',
    intro: 'Convert PDF to Markdown online free, right in your browser. Select a PDF up to 200 pages and 50 MB, and its text is rebuilt as Markdown: large fonts become headings, bullet and numbered lines become lists, and paragraphs stay separated. Check the rendered preview or the raw Markdown tab, then copy it or download the .md file for notes, documentation or AI tools. Your PDF is never uploaded.',
    quick: 'ToolsCresta PDF to Markdown Converter turns a PDF into clean Markdown with headings detected from font size and lists preserved, with preview and raw tabs. It is free, needs no sign-up, and your PDF never leaves your device. Up to 200 pages and 50 MB.',
    steps: [
      'Select or drag in one PDF up to 200 pages and 50 MB with selectable text.',
      'Press Convert to Markdown and watch the page-by-page progress.',
      'Check the rendered preview tab, or switch to raw Markdown to see the .md source.',
      'Copy the Markdown or download the .md file.'
    ],
    uses: [
      'Feed PDF content into AI tools, RAG pipelines and chatbots as clean Markdown.',
      'Turn lecture or report PDFs into editable notes in Obsidian or Notion.',
      'Recover documentation structure — headings and lists — from a PDF manual.'
    ],
    detailsHeading: 'How headings are detected, and what is not kept',
    details: [
      'The converter reads the text layer with pdf.js and compares font sizes: the most common size is body text, clearly larger lines become headings (the largest becomes #, the next ##, then ###), bullet characters and numbered starts become list items, and vertical gaps become paragraph breaks. That keeps the document structure that plain text extraction loses.',
      'Honest limits: tables come out as plain text lines, not Markdown tables, and images are not included — the page says so before you convert. A scanned PDF has no text layer, so the tool tells you plainly and links to OCR tools instead of returning an empty file. Password-protected PDFs must be unlocked first.'
    ],
    faqs: [
      { q: 'How do I convert a PDF to Markdown for free?', a: 'Select your PDF, press Convert to Markdown, check the preview or raw tab, then copy the Markdown or download the .md file. No sign-up and no watermark.' },
      { q: 'Are headings and lists preserved?', a: 'Yes, as far as the PDF allows: heading levels are detected from font size, bullet and numbered lines become Markdown lists, and paragraphs stay separated.' },
      { q: 'Are tables and images preserved?', a: 'No. Tables become plain text lines and images are not included. For table data use PDF to Excel; for page images use PDF to JPG.' },
      { q: 'Can I use the output for AI or RAG?', a: 'Yes. Clean Markdown with headings is exactly what most AI and RAG tools ingest best, and the file is generated on your device so private documents stay private.' },
      { q: 'Is my PDF uploaded?', a: 'No. Conversion runs in your browser with pdf.js; your PDF is never sent anywhere. One PDF up to 200 pages and 50 MB.' },
      { q: 'What about scanned PDFs?', a: 'A scanned PDF has no text layer to convert. The tool says so and links to OCR PDF and Image to Text, which read scanned pages in English and Urdu.' }
    ],
    related: ['/pdf-to-text/', '/ocr-pdf/', '/pdf-to-word/', '/word-counter/'],
    limit: 'One PDF up to 200 pages and 50 MB with selectable text; tables become plain lines and images are not included.',
    privacy: 'Your PDF is converted in your browser on your own device and is not uploaded. One PDF up to 200 pages and 50 MB; scanned PDFs need OCR first.',
    facts: [['Price', 'Free'], ['Sign up', 'Not required'], ['Watermark', 'None'], ['Privacy', 'PDF never leaves your device — pdf.js runs in your browser'], ['Structure', 'Headings from font size, bullet and numbered lists, paragraphs'], ['Limit', 'One PDF up to 200 pages and 50 MB; tables as plain lines, no images']],
    comparison: 'Choose ToolsCresta to convert a text PDF to structured Markdown in your browser for notes and AI tools, with no upload. Choose OCR PDF first for scanned documents, or PDF to Excel when tables are the point.'
  },
  {
    id: 'text-to-speech', name: 'Text to Speech', category: 'Utilities', flag: 'TOOL_TTS_ENABLED',
    title: 'Text to Speech Online Free — Listen to Text | ToolsCresta',
    meta: 'Convert text to speech free in your browser with your device voices. English and Urdu where available, speed and pitch control, sentence highlighting.',
    intro: 'Text to speech online free, right in your browser. Type or paste up to 5,000 characters, choose a voice from your own device — English, Urdu and more where your device provides them — set the speed and pitch, and press Play. Long text is spoken sentence by sentence with the current sentence highlighted, and Pause, Resume and Stop are always one tap away. Your text is never sent anywhere.',
    quick: 'ToolsCresta Text to Speech reads typed or pasted text aloud using your browser speechSynthesis voices, with speed and pitch control and sentence highlighting. It is free, needs no sign-up, and your text never leaves your device. Up to 5,000 characters at a time.',
    steps: [
      'Type or paste your text — up to 5,000 characters, with a live count.',
      'Choose a voice from your device list and set speed and pitch.',
      'Press Play and follow the highlighted sentence as it is spoken.',
      'Pause, resume or stop at any time.'
    ],
    uses: [
      'Listen to study notes and assignments instead of reading them.',
      'Proofread writing by hearing awkward sentences aloud.',
      'Hear how English or Urdu words are pronounced by your device voice.'
    ],
    detailsHeading: 'Voices, quality and the download truth',
    details: [
      'The voices come from your own device and browser through the speechSynthesis API, so the list differs between phones and computers: most devices include English voices, and Urdu appears where the device has an Urdu voice installed. Quality is whatever your device provides — newer devices sound natural, older ones more robotic.',
      'Honest limit: browsers cannot save speechSynthesis audio as an MP3 file, so this tool is for listening and offers no download button — any site promising one from this API is misleading you. On mobile, speech may pause when the screen locks; keep the screen on for long text. Your text stays in the browser and is never sent to a server.'
    ],
    faqs: [
      { q: 'How do I convert text to speech for free?', a: 'Paste your text, choose a voice, set speed and pitch, and press Play. Your browser speaks it aloud with sentence highlighting. No sign-up.' },
      { q: 'Can I download the audio as MP3?', a: 'No, and the page says so honestly: the browser speechSynthesis API plays sound but cannot save it as a file. This tool is for listening; there is no fake download button.' },
      { q: 'Does it support Urdu?', a: 'If your device has an Urdu voice, it appears in the voice list and Urdu text is spoken with it. If no Urdu voice is installed, the tool tells you instead of reading Urdu with an English voice silently.' },
      { q: 'Is my text sent anywhere?', a: 'No. Speech is generated by your browser on your device; your text is never uploaded or stored.' },
      { q: 'Why does long text stop on some sites but not here?', a: 'Browsers cut off very long utterances, so this tool splits text into sentences and queues them one by one, highlighting each as it plays.' }
    ],
    related: ['/word-counter/', '/image-to-text/', '/pdf-to-text/', '/password-generator/'],
    limit: 'Up to 5,000 characters at a time; voices and quality depend on your device, and audio download is not possible from browser speech.',
    privacy: 'Your text is spoken by your browser on your own device and is never sent or stored. Up to 5,000 characters at a time.',
    facts: [['Price', 'Free'], ['Sign up', 'Not required'], ['Watermark', 'None'], ['Privacy', 'Text never leaves your device — browser speechSynthesis'], ['Voices', 'Your device voices, English and Urdu where installed, speed and pitch control'], ['Limit', '5,000 characters at a time; no MP3 download is possible from browser speech']],
    comparison: 'Choose ToolsCresta to listen to text aloud free in your browser with device voices and sentence highlighting. Choose a studio voice service instead when you need a downloadable MP3 or a specific narrator voice.'
  }
];

const routeOf = tool => '/' + tool.id + '/';
export const phase2Routes = PHASE2_TOOLS.map(tool => [
  routeOf(tool), tool.title, tool.meta, tool.quick, tool.title.split(' | ')[0],
]);
export const phase2RouteCopy = Object.fromEntries(PHASE2_TOOLS.map(tool => [routeOf(tool), {
  intro: tool.intro, steps: tool.steps, uses: tool.uses,
  detailsHeading: tool.detailsHeading, details: tool.details,
}]));
export const phase2Faqs = Object.fromEntries(PHASE2_TOOLS.map(tool => [routeOf(tool), tool.faqs]));
export const phase2Guidance = Object.fromEntries(PHASE2_TOOLS.map(tool => [routeOf(tool), [
  tool.steps[0] + ' ' + tool.steps[1],
  tool.limit,
]]));
export const phase2Related = Object.fromEntries(PHASE2_TOOLS.map(tool => [routeOf(tool), tool.related]));
export const phase2Aeo = Object.fromEntries(PHASE2_TOOLS.map(tool => [routeOf(tool), {
  applicationCategory: 'UtilityApplication',
  quickAnswer: tool.quick,
  facts: tool.facts,
}]));
export const phase2Comparison = Object.fromEntries(PHASE2_TOOLS.map(tool => [routeOf(tool), tool.comparison]));
export const phase2ToolOrder = PHASE2_TOOLS.map(tool => [routeOf(tool), tool.title.split(' | ')[0]]);
export const phase2LlmsLines = PHASE2_TOOLS.map(tool =>
  '- [' + tool.name + '](https://toolscresta.com/' + tool.id + '/): ' + tool.quick);
export const phase2Categories = Object.fromEntries(PHASE2_TOOLS.map(tool => [routeOf(tool), tool.category]));
