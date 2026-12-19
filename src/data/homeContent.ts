/** Compact homepage previews, kept separate from full blog article bodies. */
export const HOME_BLOG_PREVIEWS = [
  {
    "id": "post-1",
    "slug": "how-qr-codes-work-and-when-to-use-them",
    "title": "How QR Codes Work and When to Use Them: A Practical Guide",
    "excerpt": "QR codes have become ubiquitous for sharing links, contact details, and Wi-Fi networks. Discover how error correction ensures scannability and how to format data safely.",
    "readTime": "4 min read"
  },
  {
    "id": "post-2",
    "slug": "how-to-reduce-pdf-file-size-without-ruining-readability",
    "title": "How to Reduce PDF File Size Without Ruining Readability",
    "excerpt": "Bloated PDF files slow down email delivery and fail upload limits. Understand why PDFs grow so large and how modern compressors shrink them safely.",
    "readTime": "5 min read"
  },
  {
    "id": "post-3",
    "slug": "transparent-png-vs-jpeg-which-format-should-you-use",
    "title": "Transparent PNG vs JPEG: Which Format Should You Use?",
    "excerpt": "Need a cutout for e-commerce, logos, or web graphics? Learn the fundamental differences between 32-bit PNG alpha transparency and 24-bit JPEG compression.",
    "readTime": "4 min read"
  }
] as const;

export const FAQ_ITEMS = [
  {
    q: 'Does ToolsCresta store or retain my uploaded files?',
    a: 'Many ToolsCresta utilities process files in your browser. Some optional services may transmit data for server-side processing. Please check the privacy notice shown by each tool before uploading sensitive content.'
  },
  {
    q: 'Is ToolsCresta completely free to use?',
    a: 'The core browser-based QR, PDF and image tools are available without a subscription. Some optional AI or server-assisted features may have usage limits or need a configured provider.'
  },
  {
    q: 'Why does the QR Code Generator not provide redirect links?',
    a: 'ToolsCresta encodes a static QR pattern directly in your browser, without a ToolsCresta redirect tracker. The QR image itself does not expire, but a website URL inside it can stop working if the destination changes or goes offline.'
  },
  {
    q: 'Why didn\'t my PDF compress to a smaller size?',
    a: 'Compression mainly works by downscaling and re-encoding embedded images. A PDF with no images, or with images that are already well compressed, may not get smaller; some scanned image formats also cannot be recompressed in the browser. ToolsCresta reports genuine before-and-after byte counts and returns your original file unchanged when no reduction is possible.'
  },
  {
    q: 'Why can I only export transparent cutouts as PNG?',
    a: 'The JPEG image standard does not support alpha channel transparency. To save an image cutout as JPEG, ToolsCresta requires flattening the subject onto a solid background color (such as white or black) to avoid black-box edge artifacts.'
  },
  {
    q: 'Are there free online tools that do not upload my files?',
    a: 'Yes. Many ToolsCresta tools process files in your browser, so the file stays on your device. Some optional services may transmit data for server-side processing, so check the privacy notice shown by each tool before uploading sensitive content.'
  },
  {
    q: 'How can I use PDF tools online without signing up?',
    a: 'The core PDF tools are available without a subscription. Open the tool, follow the on-screen steps and download the result — you do not need to create an account to use them.'
  }
];
